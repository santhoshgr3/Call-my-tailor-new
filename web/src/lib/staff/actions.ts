"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { hashPassword, verifyPassword, requireAdmin, getCurrentUser } from "@/lib/auth";
import { createStaffSession, destroyStaffSession, requireStaff, getStaff } from "./auth";
import { can, isRole, isStage, ROLES, STAGES } from "./shared";

const text = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);
const money = (fd: FormData, k: string) => {
  const n = Math.round(Number(fd.get(k)));
  return Number.isFinite(n) && n > 0 ? Math.min(n, 10_000_000) : 0;
};
const date = (fd: FormData, k: string) => {
  const d = new Date(text(fd, k, 10));
  return Number.isNaN(d.getTime()) ? null : d;
};
const username = (fd: FormData) => text(fd, "username", 40).toLowerCase().replace(/\s+/g, "");

export async function login(fd: FormData) {
  const fail = (code: string): never => redirect(`/staff/login?error=${code}`);
  const s = await db.staff.findUnique({ where: { username: username(fd) } });
  if (!s || !s.isActive) return fail("bad");
  if (s.lockedUntil && s.lockedUntil > new Date()) return fail("locked");
  if (!(await verifyPassword(String(fd.get("password") ?? ""), s.passwordHash))) {
    // 5 wrong tries locks the account for 15 minutes
    const n = s.failedLogins + 1;
    await db.staff.update({
      where: { id: s.id },
      data: { failedLogins: n >= 5 ? 0 : n, lockedUntil: n >= 5 ? new Date(Date.now() + 15 * 60_000) : null },
    });
    return fail(n >= 5 ? "locked" : "bad");
  }
  await db.staff.update({ where: { id: s.id }, data: { failedLogins: 0, lockedUntil: null } });
  await createStaffSession(s.id);
  redirect("/staff");
}

export async function logout() {
  await destroyStaffSession();
  redirect("/staff/login");
}

/** The first manager: only the website admin can create it, and only while there is none. */
export async function createFirstManager(fd: FormData) {
  await requireAdmin();
  if (await db.staff.count({ where: { role: "manager" } })) redirect("/staff/login");
  const name = text(fd, "name", 80);
  const user = username(fd);
  const pw = String(fd.get("password") ?? "");
  if (!name || user.length < 3 || pw.length < 8) redirect("/staff/setup?error=1");
  const s = await db.staff.create({
    data: { name, username: user, role: "manager", passwordHash: await hashPassword(pw) },
  });
  await createStaffSession(s.id);
  redirect("/staff");
}

/** Accounts can be managed by a staff manager (in /staff/team) or by the website admin (in /admin/staff). */
async function teamManager(fd: FormData) {
  const back = text(fd, "back", 20) === "admin" ? "/admin/staff" : "/staff/team";
  const staff = await getStaff();
  if (staff && can.manageTeam(staff.role)) return { selfId: staff.id as string | null, back };
  const user = await getCurrentUser();
  if (user?.role === "admin") return { selfId: null, back: "/admin/staff" };
  redirect("/staff/login");
}

export async function addStaff(fd: FormData) {
  const { back } = await teamManager(fd);
  const name = text(fd, "name", 80);
  const user = username(fd);
  const role = text(fd, "role", 20);
  const pw = String(fd.get("password") ?? "");
  if (!name || user.length < 3 || pw.length < 8 || !isRole(role)) redirect(`${back}?error=invalid`);
  if (await db.staff.findUnique({ where: { username: user } })) redirect(`${back}?error=taken`);
  await db.staff.create({ data: { name, username: user, role, passwordHash: await hashPassword(pw) } });
  redirect(`${back}?saved=1`);
}

export async function updateStaff(fd: FormData) {
  const { selfId, back } = await teamManager(fd);
  const id = text(fd, "id", 40);
  const role = text(fd, "role", 20);
  const pw = String(fd.get("password") ?? "");
  if (!isRole(role) || (pw && pw.length < 8)) redirect(`${back}?error=invalid`);
  const self = id === selfId; // a manager can't lock themselves out
  await db.staff.update({
    where: { id },
    data: {
      ...(self ? {} : { role, isActive: fd.get("isActive") === "on" }),
      ...(pw ? { passwordHash: await hashPassword(pw), failedLogins: 0, lockedUntil: null } : {}),
    },
  });
  redirect(`${back}?saved=1`);
}

/** Loads a job only if this person is allowed to see it. */
async function visibleOrder(staff: { id: string; role: string }, id: string) {
  return db.workOrder.findFirst({
    where: { id, ...(can.seeAllOrders(staff.role) ? {} : { assignedToId: staff.id }) },
    include: { assignedTo: { select: { name: true } } },
  });
}

async function activeStaffId(id: string) {
  if (!id) return null;
  return (await db.staff.findFirst({ where: { id, isActive: true }, select: { id: true } }))?.id ?? null;
}

export async function createOrder(fd: FormData) {
  const me = await requireStaff(can.createOrder);
  const customerName = text(fd, "customerName", 100);
  const phone = text(fd, "phone", 20);
  const garments = text(fd, "garments", 2000);
  if (!customerName || !phone || !garments) redirect("/staff/orders/new?error=1");
  const o = await db.workOrder.create({
    data: {
      customerName,
      phone,
      garments,
      address: text(fd, "address", 500) || null,
      measurements: text(fd, "measurements", 4000) || null,
      notes: text(fd, "notes", 2000) || null,
      total: money(fd, "total"),
      advance: money(fd, "advance"),
      dueDate: date(fd, "dueDate"),
      // field staff keep their own jobs; others pick a person
      assignedToId: can.assign(me.role) ? await activeStaffId(text(fd, "assignedToId", 40)) : me.id,
      createdBy: me.name,
      logs: { create: { staffName: me.name, action: "Order taken" } },
    },
  });
  redirect(`/staff/orders/${o.id}`);
}

export async function updateOrder(fd: FormData) {
  const me = await requireStaff(can.editOrder);
  const o = await visibleOrder(me, text(fd, "id", 40));
  if (!o) redirect("/staff");
  const assignedToId = can.assign(me.role) ? await activeStaffId(text(fd, "assignedToId", 40)) : o.assignedToId;
  const data = {
    customerName: text(fd, "customerName", 100) || o.customerName,
    phone: text(fd, "phone", 20) || o.phone,
    garments: text(fd, "garments", 2000) || o.garments,
    address: text(fd, "address", 500) || null,
    measurements: text(fd, "measurements", 4000) || null,
    notes: text(fd, "notes", 2000) || null,
    total: money(fd, "total"),
    advance: money(fd, "advance"),
    dueDate: date(fd, "dueDate"),
    assignedToId,
  };
  const changes: string[] = [];
  if (data.total !== o.total || data.advance !== o.advance)
    changes.push(`Payment: total ₹${data.total}, paid ₹${data.advance}`);
  if (assignedToId !== o.assignedToId) {
    const who = assignedToId ? await db.staff.findUnique({ where: { id: assignedToId } }) : null;
    changes.push(who ? `Assigned to ${who.name}` : "Unassigned");
  }
  await db.workOrder.update({
    where: { id: o.id },
    data: { ...data, logs: { create: { staffName: me.name, action: changes.join(" · ") || "Details updated" } } },
  });
  revalidatePath(`/staff/orders/${o.id}`);
  redirect(`/staff/orders/${o.id}?saved=1`);
}

export async function changeStage(fd: FormData) {
  const me = await requireStaff();
  const o = await visibleOrder(me, text(fd, "id", 40));
  if (!o) redirect("/staff");
  const stage = text(fd, "stage", 20);
  const note = text(fd, "note", 500) || null;
  const moved = isStage(stage) && stage !== o.stage && (stage !== "cancelled" || can.cancel(me.role));
  if (moved || note) {
    await db.workOrder.update({
      where: { id: o.id },
      data: {
        ...(moved ? { stage } : {}),
        logs: { create: { staffName: me.name, note, action: moved ? `Status: ${STAGES[stage]}` : "Note" } },
      },
    });
  }
  revalidatePath(`/staff/orders/${o.id}`);
  redirect(`/staff/orders/${o.id}?saved=1`);
}

/** Copy a website order or home-visit booking into the staff job list (once). */
export async function addToJobs(fd: FormData) {
  const me = await requireStaff(can.seeIncoming);
  const kind = text(fd, "kind", 20);
  const id = text(fd, "id", 40);
  const ref = `${kind}:${id}`;
  const existing = await db.workOrder.findUnique({ where: { sourceRef: ref } });
  if (existing) redirect(`/staff/orders/${existing.id}`);

  let data: { customerName: string; phone: string; address: string | null; garments: string; total: number; advance: number; notes: string | null };
  if (kind === "website") {
    const o = await db.order.findUnique({ where: { id }, include: { items: true } });
    if (!o) redirect("/staff/incoming");
    let a: Record<string, string> = {};
    try {
      a = JSON.parse(o.shippingAddress);
    } catch {}
    data = {
      customerName: a.fullName || o.email,
      phone: o.phone,
      address: [a.line1, a.line2, a.city, a.state, a.pincode].filter(Boolean).join(", ") || null,
      garments: o.items.map((i) => `${i.qty} × ${i.name}`).join("\n"),
      total: o.total,
      advance: o.paymentStatus === "paid" ? o.total : 0,
      notes: [`Website order ${o.orderNumber}`, o.notes].filter(Boolean).join("\n"),
    };
  } else if (kind === "home_visit") {
    const b = await db.homeVisitBooking.findUnique({ where: { id }, include: { items: true } });
    if (!b) redirect("/staff/incoming");
    data = {
      customerName: b.name,
      phone: b.phone,
      address: [b.address, b.city, b.pincode].filter(Boolean).join(", ") || null,
      garments: b.items.map((i) => `${i.qty} × ${i.title}`).join("\n") || "Home visit",
      total: b.totalPrice,
      advance: 0,
      notes: [`Home visit: ${b.preferredDate ?? ""} ${b.preferredTime ?? ""}`.trim(), b.message].filter(Boolean).join("\n"),
    };
  } else redirect("/staff/incoming");

  const job = await db.workOrder.create({
    data: {
      ...data,
      source: kind,
      sourceRef: ref,
      createdBy: me.name,
      logs: { create: { staffName: me.name, action: `Added from ${kind === "website" ? "website order" : "home visit"} (${ROLES[me.role as keyof typeof ROLES]})` } },
    },
  });
  redirect(`/staff/orders/${job.id}`);
}
