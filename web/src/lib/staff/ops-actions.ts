"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "./auth";
import { can, normPhone, PAY_MODES } from "./shared";
import { dayDate, todayIST } from "./format";

const text = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);
const num = (fd: FormData, k: string) => {
  const n = Number(text(fd, k, 14));
  return Number.isFinite(n) ? n : 0;
};
const isoRe = /^\d{4}-\d{2}-\d{2}$/;
function go(path: string, q = ""): never {
  redirect(`${path}${q}`);
}

/* ------------------------------ vendors ------------------------------ */
export async function saveVendor(fd: FormData) {
  await requireStaff(can.purchases);
  const id = text(fd, "id", 40);
  const name = text(fd, "name", 100);
  if (!name) go("/staff/vendors", "?error=1");
  const data = {
    name,
    phone: normPhone(text(fd, "phone", 20)) || text(fd, "phone", 20) || null,
    address: text(fd, "address", 300) || null,
    gst: text(fd, "gst", 30) || null,
    notes: text(fd, "notes", 500) || null,
    ...(id ? { isActive: fd.get("isActive") === "on" } : {}),
  };
  if (id) await db.vendor.update({ where: { id }, data }).catch(() => null);
  else await db.vendor.create({ data });
  go("/staff/vendors", "?saved=1");
}

/* ----------------------------- inventory ----------------------------- */
export async function saveItem(fd: FormData) {
  const me = await requireStaff(can.inventory);
  const id = text(fd, "id", 40);
  const name = text(fd, "name", 100);
  if (!name) go("/staff/inventory", "?error=1");
  const barcode = text(fd, "barcode", 40) || null;
  const data = { name, group: text(fd, "group", 60) || "General", unit: text(fd, "unit", 20) || "pcs", barcode, minStock: Math.max(0, num(fd, "minStock")) };
  try {
    if (id) await db.inventoryItem.update({ where: { id }, data: { ...data, isActive: fd.get("isActive") === "on" } });
    else {
      const it = await db.inventoryItem.create({ data: { ...data, stock: Math.max(0, num(fd, "stock")) } });
      if (it.stock) await db.stockMove.create({ data: { itemId: it.id, qty: it.stock, reason: "adjust", note: "Opening stock", createdBy: me.name } });
    }
  } catch {
    go("/staff/inventory", "?error=barcode");
  }
  go("/staff/inventory", "?saved=1");
}

export async function moveStock(fd: FormData) {
  const me = await requireStaff(can.inventory);
  const itemId = text(fd, "itemId", 40);
  const kind = text(fd, "kind", 10); // in | used
  const qty = Math.abs(num(fd, "qty"));
  const item = await db.inventoryItem.findUnique({ where: { id: itemId } });
  if (!item || !qty) go("/staff/inventory", "?error=1");
  const signed = kind === "used" ? -qty : qty;
  if (item.stock + signed < 0) go("/staff/inventory", "?error=low");
  const ok = await db.inventoryItem.updateMany({ where: { id: itemId, ...(signed < 0 ? { stock: { gte: qty } } : {}) }, data: { stock: { increment: signed } } });
  if (!ok.count) go("/staff/inventory", "?error=low");
  await db.stockMove.create({ data: { itemId, qty: signed, reason: kind === "used" ? "used" : "adjust", note: text(fd, "note", 200) || null, createdBy: me.name } });
  go("/staff/inventory", "?saved=1");
}

/* ----------------------------- purchases ----------------------------- */
export async function createPurchase(fd: FormData) {
  const me = await requireStaff(can.purchases);
  const vendorId = text(fd, "vendorId", 40);
  const vendor = await db.vendor.findFirst({ where: { id: vendorId, isActive: true } });
  if (!vendor) go("/staff/purchases", "?error=vendor");
  const names = fd.getAll("name").map((v) => String(v).trim().slice(0, 120));
  const qtys = fd.getAll("qty").map((v) => Number(v));
  const costs = fd.getAll("unitCost").map((v) => Math.round(Number(v)));
  const itemIds = fd.getAll("itemId").map((v) => String(v));
  const known = new Map((await db.inventoryItem.findMany({ select: { id: true, name: true } })).map((i) => [i.id, i.name]));
  const rows = names
    .map((n, i) => {
      const itemId = known.has(itemIds[i]) ? itemIds[i] : null;
      return { name: n || (itemId ? known.get(itemId)! : ""), qty: qtys[i], unitCost: costs[i] || 0, itemId };
    })
    .filter((r) => r.name && r.qty > 0 && r.unitCost >= 0);
  if (!rows.length) go("/staff/purchases", "?error=items");
  const exp = text(fd, "expected", 10);
  const po = await db.purchaseOrder.create({
    data: { vendorId: vendor.id, expected: isoRe.test(exp) ? dayDate(exp) : null, notes: text(fd, "notes", 300) || null, createdBy: me.name, items: { create: rows } },
  });
  go(`/staff/purchases/${po.id}`);
}

/** Mark delivered: adds each linked inventory item to stock. */
export async function receivePurchase(fd: FormData) {
  const me = await requireStaff(can.purchases);
  const id = text(fd, "id", 40);
  const po = await db.purchaseOrder.findUnique({ where: { id }, include: { items: true } });
  if (!po || po.status !== "ordered") go("/staff/purchases");
  await db.$transaction(async (tx) => {
    // only the first press gets through, so a double tap can't add the stock twice
    const first = await tx.purchaseOrder.updateMany({ where: { id, status: "ordered" }, data: { status: "received" } });
    if (!first.count) return;
    const items = po.items.filter((i) => i.itemId);
    for (const i of items) await tx.inventoryItem.update({ where: { id: i.itemId! }, data: { stock: { increment: i.qty } } });
    if (items.length) await tx.stockMove.createMany({ data: items.map((i) => ({ itemId: i.itemId!, qty: i.qty, reason: "purchase", note: `PO #${po.number}`, createdBy: me.name })) });
  }, { timeout: 20_000 });
  go(`/staff/purchases/${id}`, "?saved=1");
}

export async function cancelPurchase(fd: FormData) {
  await requireStaff(can.purchases);
  await db.purchaseOrder.updateMany({ where: { id: text(fd, "id", 40), status: "ordered" }, data: { status: "cancelled" } });
  go(`/staff/purchases/${text(fd, "id", 40)}`);
}

export async function payPurchase(fd: FormData) {
  const me = await requireStaff(can.purchases);
  const id = text(fd, "id", 40);
  const po = await db.purchaseOrder.findUnique({ where: { id }, include: { items: true, payments: true } });
  if (!po || po.status === "cancelled") go("/staff/purchases");
  const total = po.items.reduce((s, i) => s + Math.round(i.qty * i.unitCost), 0);
  const due = total - po.payments.reduce((s, p) => s + p.amount, 0);
  const amount = Math.round(num(fd, "amount"));
  if (amount <= 0 || amount > due) go(`/staff/purchases/${id}`, "?error=amount");
  const mode = text(fd, "mode", 10);
  await db.poPayment.create({ data: { poId: id, amount, mode: mode in PAY_MODES ? mode : "cash", createdBy: me.name } });
  go(`/staff/purchases/${id}`, "?saved=1");
}

/* ------------------------------ payroll ------------------------------ */
const monthDays = (ym: string) => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();

/** Work out one employee's pay for a month (yyyy-mm) or a week (yyyy-mm-dd, the Monday). */
export async function computePay(staff: { id: string; salaryBasis: string; salaryAmount: number }, period: string) {
  const isMonth = period.length === 7;
  const from = isMonth ? `${period}-01` : period;
  const toD = isMonth ? `${period}-${String(monthDays(period)).padStart(2, "0")}` : new Date(dayDate(period).getTime() + 6 * 864e5).toISOString().slice(0, 10);
  const att = await db.attendance.findMany({ where: { staffId: staff.id, day: { gte: from, lte: toD }, status: "present", checkIn: { not: null } } });
  const days = att.length;
  let base = 0;
  if (staff.salaryBasis === "monthly") base = isMonth ? Math.round((staff.salaryAmount / 26) * Math.min(26, days)) : 0;
  if (staff.salaryBasis === "weekly") base = !isMonth ? Math.round((staff.salaryAmount / 6) * Math.min(6, days)) : 0;
  let pieces = 0;
  if (staff.salaryBasis === "piece") {
    const done = await db.staffTask.findMany({
      where: { assignedToId: staff.id, status: "done", doneAt: { gte: new Date(`${from}T00:00:00+05:30`), lt: new Date(new Date(`${toD}T00:00:00+05:30`).getTime() + 864e5) } },
      select: { rate: true, doneAt: true, line: { select: { qty: true } } },
    });
    // a finished piece is paid once: leave out days already on this person's slips of the other kind
    const other = (await db.payslip.findMany({ where: { staffId: staff.id }, select: { period: true } })).map((s) => s.period).filter((p) => (p.length === 7) !== isMonth);
    const covered = (day: string) => other.some((p) => (p.length === 7 ? day.startsWith(p) : day >= p && day <= new Date(dayDate(p).getTime() + 6 * 864e5).toISOString().slice(0, 10)));
    pieces = done.filter((t) => !covered(new Date(t.doneAt!.getTime() + 330 * 60_000).toISOString().slice(0, 10))).reduce((s, t) => s + t.rate * t.line.qty, 0);
  }
  return { days, base, pieces, from, to: toD };
}

export async function generatePayslips(fd: FormData) {
  const me = await requireStaff(can.payroll);
  let period = text(fd, "period", 10);
  if (!/^\d{4}-\d{2}$/.test(period) && !isoRe.test(period)) go("/staff/payroll", "?error=1");
  const isMonth = period.length === 7;
  // weekly pay always runs Monday to Sunday, whichever day was picked
  if (!isMonth) { const d = dayDate(period); period = new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10); }
  const staff = await db.staff.findMany({ where: { isActive: true, salaryBasis: isMonth ? { in: ["monthly", "piece"] } : { in: ["weekly", "piece"] } } });
  for (const s of staff) {
    const c = await computePay(s, period);
    const exists = await db.payslip.findUnique({ where: { staffId_period: { staffId: s.id, period } } });
    if (exists) {
      if (exists.status === "draft") await db.payslip.update({ where: { id: exists.id }, data: { days: c.days, base: c.base, pieces: c.pieces, net: Math.max(0, c.base + c.pieces + exists.bonus - exists.deduction) } });
      continue;
    }
    if (s.salaryBasis === "piece" && !c.pieces) continue; // nothing finished, nothing to pay
    await db.payslip.create({ data: { staffId: s.id, period, basis: s.salaryBasis, days: c.days, base: c.base, pieces: c.pieces, net: c.base + c.pieces, createdBy: me.name } });
  }
  go("/staff/payroll", `?p=${period}`);
}

export async function savePayslip(fd: FormData) {
  await requireStaff(can.payroll);
  const id = text(fd, "id", 40);
  const slip = await db.payslip.findUnique({ where: { id } });
  if (!slip || slip.status === "paid") go("/staff/payroll");
  const bonus = Math.max(0, Math.round(num(fd, "bonus")));
  const deduction = Math.max(0, Math.round(num(fd, "deduction")));
  await db.payslip.update({ where: { id }, data: { bonus, deduction, net: Math.max(0, slip.base + slip.pieces + bonus - deduction), note: text(fd, "note", 200) || null } });
  go("/staff/payroll", `?p=${slip.period}`);
}

export async function payPayslip(fd: FormData) {
  await requireStaff(can.payroll);
  const slip = await db.payslip.findUnique({ where: { id: text(fd, "id", 40) } });
  if (!slip) go("/staff/payroll");
  await db.payslip.updateMany({ where: { id: slip.id, status: "draft" }, data: { status: "paid", paidOn: todayIST() } });
  go("/staff/payroll", `?p=${slip.period}`);
}

/* ----------------------- employee details & requests ----------------------- */
export async function saveEmployeeDetails(fd: FormData) {
  await requireStaff(can.employees);
  const id = text(fd, "id", 40);
  const basis = text(fd, "salaryBasis", 10);
  await db.staff.update({
    where: { id },
    data: {
      dob: isoRe.test(text(fd, "dob", 10)) ? text(fd, "dob", 10) : null,
      gender: ["male", "female", "other"].includes(text(fd, "gender", 10)) ? text(fd, "gender", 10) : null,
      bloodGroup: text(fd, "bloodGroup", 5) || null,
      address: text(fd, "address", 300) || null,
      emergency: text(fd, "emergency", 100) || null,
      salaryBasis: ["monthly", "weekly", "piece", "none"].includes(basis) ? basis : "monthly",
      salaryAmount: Math.max(0, Math.round(num(fd, "salaryAmount"))),
    },
  });
  go(`/staff/employees/${id}`, "?saved=1");
}

export async function requestLeave(fd: FormData) {
  const me = await requireStaff();
  const day = text(fd, "day", 10);
  const kind = text(fd, "kind", 5) === "ot" ? "ot" : "leave";
  if (!isoRe.test(day)) go("/staff/attendance", "?error=1");
  await db.leaveRequest.create({ data: { staffId: me.id, kind, day, hours: kind === "ot" ? Math.min(12, Math.max(0.5, num(fd, "hours") || 1)) : 0, reason: text(fd, "reason", 200) || null } });
  go("/staff/attendance", "?sent=1");
}

export async function decideRequest(fd: FormData) {
  await requireStaff(can.attendanceAll);
  const r = await db.leaveRequest.findUnique({ where: { id: text(fd, "id", 40) } });
  const ok = text(fd, "decision", 10) === "approve";
  if (!r || r.status !== "pending") go("/staff/attendance");
  const first = await db.leaveRequest.updateMany({ where: { id: r.id, status: "pending" }, data: { status: ok ? "approved" : "rejected" } });
  if (!first.count) go("/staff/attendance"); // already decided, so overtime isn't added twice
  if (ok && r.kind === "leave") {
    await db.attendance.upsert({ where: { staffId_day: { staffId: r.staffId, day: r.day } }, create: { staffId: r.staffId, day: r.day, status: "leave" }, update: { status: "leave", checkIn: null, checkOut: null } });
  }
  if (ok && r.kind === "ot") {
    await db.attendance.upsert({ where: { staffId_day: { staffId: r.staffId, day: r.day } }, create: { staffId: r.staffId, day: r.day, otHours: r.hours }, update: { otHours: { increment: r.hours } } });
  }
  go("/staff/attendance");
}

export async function deleteImage(fd: FormData) {
  await requireStaff(can.design);
  const id = text(fd, "id", 40);
  await db.staffImage.deleteMany({ where: { id } });
  const back = text(fd, "back", 80);
  go(back.startsWith("/staff/") ? back : "/staff/design");
}
