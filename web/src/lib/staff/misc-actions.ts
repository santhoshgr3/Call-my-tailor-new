"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "./auth";
import { getShop } from "./data";
import { can, metresBetween, normPhone, toNum } from "./shared";
import { todayIST } from "./format";
import { visitorId } from "./access";

const text = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);
const isoDay = /^\d{4}-\d{2}-\d{2}$/;

export async function addAppointment(fd: FormData) {
  const me = await requireStaff(can.orders);
  const clientName = text(fd, "clientName", 100);
  const date = text(fd, "date", 10);
  const time = text(fd, "time", 5) || "10:00";
  const toVisits = text(fd, "back", 10) === "visits";
  if (!clientName || !isoDay.test(date) || !/^\d{2}:\d{2}$/.test(time)) redirect(toVisits ? "/staff/visits?error=1" : `/staff/calendar?m=${date.slice(0, 7)}&error=1`);
  await db.appointment.create({
    data: { clientName, phone: text(fd, "phone", 20) || null, note: text(fd, "note", 300) || null, address: text(fd, "address", 300) || null, assignedToId: await visitorId(text(fd, "staffId", 40)), at: new Date(`${date}T${time}:00+05:30`), createdBy: me.name },
  });
  if (toVisits) redirect("/staff/visits?saved=1");
  redirect(`/staff/calendar?m=${date.slice(0, 7)}`);
}

export async function deleteAppointment(fd: FormData) {
  await requireStaff(can.orders);
  await db.appointment.delete({ where: { id: text(fd, "id", 40) } }).catch(() => null);
  redirect(text(fd, "back", 10) === "visits" ? "/staff/visits" : `/staff/calendar?m=${text(fd, "m", 7)}`);
}

export async function checkIn(fd: FormData) {
  const me = await requireStaff();
  const shop = await getShop();
  let place = "shop";
  let geo: string | null = null;
  if (shop.geoRequired || can.field(me.role)) {
    const lat = Number(fd.get("lat"));
    const lng = Number(fd.get("lng"));
    const acc = Math.min(100, Math.max(0, Number(fd.get("acc")) || 0));
    if (!fd.get("lat") || !Number.isFinite(lat) || !Number.isFinite(lng)) redirect("/staff/attendance?error=nogps");
    // GPS is never exact, so give the phone's own accuracy (up to 100 m) as benefit of the doubt
    if (metresBetween(lat, lng, shop.geoLat, shop.geoLng) - acc > shop.geoRadius) {
      // field staff start their day at a customer's home; everyone else must be at the shop
      if (!can.field(me.role)) redirect("/staff/attendance?error=far");
      place = "field";
      geo = `${lat.toFixed(5)},${lng.toFixed(5)}`;
    }
  }
  const day = todayIST();
  const before = await db.attendance.findUnique({ where: { staffId_day: { staffId: me.id, day } }, select: { checkIn: true } });
  await db.attendance.upsert({
    where: { staffId_day: { staffId: me.id, day } },
    create: { staffId: me.id, day, checkIn: new Date(), place, geo },
    // coming back after a check-out keeps the first check-in, so the morning still counts
    update: { ...(before?.checkIn ? {} : { checkIn: new Date(), place, geo }), checkOut: null, status: "present" },
  });
  redirect(can.field(me.role) ? "/staff" : "/staff/attendance");
}

export async function checkOut() {
  const me = await requireStaff();
  const day = todayIST();
  await db.attendance.updateMany({ where: { staffId: me.id, day, checkOut: null, checkIn: { not: null } }, data: { checkOut: new Date() } });
  redirect("/staff/attendance");
}

/** Manager marks someone on leave (or clears it) for a day. */
export async function toggleLeave(fd: FormData) {
  await requireStaff(can.attendanceAll);
  const staffId = text(fd, "staffId", 40);
  const day = isoDay.test(text(fd, "day", 10)) ? text(fd, "day", 10) : todayIST();
  const row = await db.attendance.findUnique({ where: { staffId_day: { staffId, day } } });
  if (row?.status === "leave") await db.attendance.delete({ where: { id: row.id } });
  else await db.attendance.upsert({ where: { staffId_day: { staffId, day } }, create: { staffId, day, status: "leave" }, update: { status: "leave", checkIn: null, checkOut: null } });
  redirect(`/staff/attendance?d=${day}`);
}

export async function addExpense(fd: FormData) {
  const me = await requireStaff(can.expenses);
  const title = text(fd, "title", 100);
  const amount = Math.round(Number(fd.get("amount")));
  const day = isoDay.test(text(fd, "day", 10)) ? text(fd, "day", 10) : todayIST();
  if (!title || !Number.isFinite(amount) || amount <= 0) redirect("/staff/expenses?error=1");
  await db.expense.create({ data: { title, amount, day, category: text(fd, "category", 40) || "General", note: text(fd, "note", 300) || null, createdBy: me.name } });
  redirect(`/staff/expenses?m=${day.slice(0, 7)}`);
}

export async function deleteExpense(fd: FormData) {
  await requireStaff(can.expenses);
  await db.expense.delete({ where: { id: text(fd, "id", 40) } }).catch(() => null);
  redirect(`/staff/expenses?m=${text(fd, "m", 7)}`);
}


/** Edit a client's saved body measurements (inches). */
export async function saveClientProfile(fd: FormData) {
  await requireStaff(can.clients);
  const id = text(fd, "id", 40);
  const c = await db.client.findUnique({ where: { id }, select: { profile: true } });
  if (!c) redirect("/staff/clients");
  const profile: Record<string, string> = {};
  for (const [k, v] of fd.entries()) {
    if (!k.startsWith("m_")) continue;
    const n = toNum(String(v));
    if (Number.isFinite(n) && n > 0 && n < 160) profile[k.slice(2, 62)] = String(Math.round(n * 10) / 10);
  }
  const nn = text(fd, "newName", 60);
  const nv = toNum(text(fd, "newValue", 10));
  if (nn && Number.isFinite(nv) && nv > 0 && nv < 160) profile[nn] = String(Math.round(nv * 10) / 10);
  profile._on = todayIST();
  await db.client.update({ where: { id }, data: { profile: JSON.stringify(profile) } });
  redirect(clientsBack(fd));
}

const clientsBack = (fd: FormData, k = "saved", v = "1") => `/staff/clients?q=${encodeURIComponent(text(fd, "q", 60))}&${k}=${v}`;

/** Correct a client's name, phone, address and so on. */
export async function saveClient(fd: FormData) {
  await requireStaff(can.clients);
  const id = text(fd, "id", 40);
  const name = text(fd, "name", 100);
  const phone = normPhone(text(fd, "phone", 20));
  if (!name || !phone) redirect(clientsBack(fd, "error", "phone"));
  if (await db.client.findFirst({ where: { phone, NOT: { id } }, select: { id: true } })) redirect(clientsBack(fd, "error", "taken"));
  const dob = text(fd, "dob", 10);
  await db.client.updateMany({ where: { id }, data: { name, phone, address: text(fd, "address", 500) || null, email: text(fd, "email", 120) || null, dob: isoDay.test(dob) ? dob : null, notes: text(fd, "notes", 500) || null } });
  redirect(clientsBack(fd));
}
