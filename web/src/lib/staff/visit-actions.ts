"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "./auth";
import { visitorId } from "./access";
import { can } from "./shared";

const text = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);
const when = (fd: FormData) => {
  const d = text(fd, "date", 10);
  const t = text(fd, "time", 5);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !/^\d{2}:\d{2}$/.test(t)) return null;
  const at = new Date(`${d}T${t}:00+05:30`);
  return Number.isNaN(at.getTime()) ? null : at;
};

/** Office: turn a website home-visit booking into a visit for someone, at a fixed time. */
export async function assignBooking(fd: FormData) {
  const me = await requireStaff(can.orders);
  const b = await db.homeVisitBooking.findUnique({ where: { id: text(fd, "bookingId", 40) } });
  const at = when(fd);
  if (!b || !at) redirect("/staff/visits?error=1");
  const assignedToId = await visitorId(text(fd, "staffId", 40));
  await db.appointment.upsert({
    where: { bookingId: b.id },
    create: {
      bookingId: b.id, clientName: b.name, phone: b.phone, note: b.message?.slice(0, 300) || null,
      address: [b.address, b.city, b.pincode].filter(Boolean).join(", ") || null, at, assignedToId, createdBy: me.name,
    },
    update: { at, assignedToId },
  });
  if (b.status === "new") await db.homeVisitBooking.update({ where: { id: b.id }, data: { status: "confirmed" } });
  redirect("/staff/visits?saved=1");
}

/** Office: change who goes, or when. A missed visit becomes planned again. */
export async function changeVisit(fd: FormData) {
  await requireStaff(can.orders);
  const at = when(fd);
  if (!at) redirect("/staff/visits?error=1");
  await db.appointment.updateMany({ where: { id: text(fd, "id", 40) }, data: { at, assignedToId: await visitorId(text(fd, "staffId", 40)), status: "planned" } });
  redirect("/staff/visits?saved=1");
}

/** The person who went (or the office) says how the visit ended. */
export async function finishVisit(fd: FormData) {
  const me = await requireStaff(can.visits);
  const v = await db.appointment.findFirst({ where: { id: text(fd, "id", 40), ...(can.orders(me.role) ? {} : { assignedToId: me.id }) } });
  const act = text(fd, "act", 10);
  if (!v || !["done", "missed"].includes(act)) redirect("/staff/visits");
  await db.appointment.update({ where: { id: v.id }, data: { status: act, outcome: text(fd, "outcome", 300) || null } });
  if (act === "done" && v.bookingId) await db.homeVisitBooking.updateMany({ where: { id: v.bookingId, status: { in: ["new", "confirmed"] } }, data: { status: "visited" } });
  redirect("/staff/visits?saved=1");
}

/** Admin: cash a field person collected has reached the shop. Only what was on screen is ticked off. */
export async function receiveCash(fd: FormData) {
  const me = await requireStaff(can.team);
  const staffId = text(fd, "staffId", 40);
  const ids = text(fd, "ids", 200_000).split(",").filter(Boolean);
  if (staffId && ids.length) {
    await db.payment.updateMany({
      where: { id: { in: ids }, receivedById: staffId, mode: "cash", handedOverAt: null },
      data: { handedOverAt: new Date(), handedOverTo: me.name },
    });
  }
  redirect("/staff/team?saved=1");
}
