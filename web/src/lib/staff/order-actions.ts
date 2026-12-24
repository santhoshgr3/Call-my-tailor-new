"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireStaff } from "./auth";
import { can, normPhone, parseSteps, PAY_MODES, LINE_STATUS } from "./shared";
import { dayDate } from "./format";
import { balances } from "./data";

const text = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const Payload = z.object({
  name: z.string().trim().min(1).max(100),
  phone: z.string(),
  address: z.string().max(500).optional(),
  reference: z.string().max(100).optional(),
  source: z.string().max(40).optional(),
  notes: z.string().max(2000).optional(),
  advance: z.number().int().min(0).max(10_000_000).optional(),
  advanceMode: z.string().optional(),
  lines: z
    .array(
      z.object({
        productTypeId: z.string().max(40).optional(),
        name: z.string().trim().min(1).max(100),
        description: z.string().max(500).optional(),
        qty: z.number().int().min(1).max(500),
        price: z.number().int().min(0).max(10_000_000),
        deliveryDate: isoDate,
        isAlteration: z.boolean().optional(),
        hasReference: z.boolean().optional(),
        sourcingRequired: z.boolean().optional(),
        rush: z.boolean().optional(),
        customizations: z.array(z.string().max(200)).max(30).optional(),
        notes: z.string().max(2000).optional(),
        measurements: z.record(z.string().max(60), z.string().max(40)).optional(),
      }),
    )
    .min(1)
    .max(30),
});

async function log(orderId: string, who: string, action: string, note?: string | null) {
  await db.orderLog.create({ data: { orderId, who, action, note: note || null } });
}

export async function createOrder(fd: FormData) {
  const me = await requireStaff(can.orders);
  let p: z.infer<typeof Payload>;
  try {
    p = Payload.parse(JSON.parse(String(fd.get("payload") ?? "{}")));
  } catch {
    redirect("/staff/orders/new?error=1");
  }
  const phone = normPhone(p.phone);
  if (!phone) redirect("/staff/orders/new?error=phone");
  if ((p.advance ?? 0) > p.lines.reduce((s, l) => s + l.price * l.qty, 0)) redirect("/staff/orders/new?error=advance");

  const client = await db.client.upsert({
    where: { phone },
    create: { phone, name: p.name, address: p.address || null },
    update: { name: p.name, ...(p.address ? { address: p.address } : {}) },
  });

  const typeIds = [...new Set(p.lines.map((l) => l.productTypeId).filter(Boolean) as string[])];
  const types = await db.productType.findMany({ where: { id: { in: typeIds } } });
  const typeById = new Map(types.map((t) => [t.id, t]));

  const order = await db.staffOrder.create({
    data: {
      clientId: client.id,
      source: p.source || "shop",
      reference: p.reference || null,
      notes: p.notes || null,
      createdBy: me.name,
      lines: {
        create: p.lines.map((l) => {
          const t = l.productTypeId ? typeById.get(l.productTypeId) : undefined;
          const steps = t ? parseSteps(t.tasks) : [];
          return {
            productTypeId: t?.id ?? null,
            name: l.name,
            description: l.description || null,
            qty: l.qty,
            price: l.price,
            deliveryDate: dayDate(l.deliveryDate),
            isAlteration: !!l.isAlteration,
            hasReference: !!l.hasReference,
            sourcingRequired: !!l.sourcingRequired,
            rush: !!l.rush,
            customizations: JSON.stringify((l.customizations ?? []).map((c) => c.trim()).filter(Boolean)),
            notes: l.notes || null,
            measurements: JSON.stringify(Object.fromEntries(Object.entries(l.measurements ?? {}).filter(([, v]) => v.trim()))),
            tasks: { create: steps.map((s, i) => ({ name: s.name, seq: i + 1, rate: s.rate })) },
          };
        }),
      },
      logs: { create: { who: me.name, action: "Order created" } },
    },
  });

  // garments that need material to be arranged get a sourcing to-do
  const made = await db.orderLine.findMany({ where: { orderId: order.id, sourcingRequired: true }, select: { id: true, name: true, deliveryDate: true } });
  if (made.length) {
    await db.sourcingItem.createMany({
      data: made.map((l) => ({ lineId: l.id, material: `Material for ${l.name}`, dueOn: l.deliveryDate ? new Date(l.deliveryDate.getTime() - 3 * 864e5) : null })),
    });
  }

  if (p.advance && p.advance > 0) {
    await db.payment.create({
      data: {
        orderId: order.id,
        amount: p.advance,
        mode: p.advanceMode && p.advanceMode in PAY_MODES ? p.advanceMode : "cash",
        note: "Advance",
        createdBy: me.name,
      },
    });
    await log(order.id, me.name, `Advance received ₹${p.advance}`);
  }
  redirect(`/staff/orders/${order.id}`);
}

async function lineOf(id: string) {
  return db.orderLine.findUnique({ where: { id }, include: { tasks: true } });
}

/** Hold / rush toggles and status moves for one product on an order. */
export async function setLine(fd: FormData) {
  const me = await requireStaff(can.orders);
  const l = await lineOf(text(fd, "lineId", 40));
  if (!l) redirect("/staff/orders");
  const act = text(fd, "act", 20);
  let data: Record<string, unknown> = {};
  let what = "";
  if (act === "hold") (data = { hold: !l.hold }), (what = l.hold ? "Taken off hold" : "Put on hold");
  else if (act === "rush") (data = { rush: !l.rush }), (what = l.rush ? "Rush removed" : "Marked rush");
  else if (act === "alteration") (data = { isAlteration: !l.isAlteration }), (what = l.isAlteration ? "Alteration removed" : "Marked as alteration");
  else if (act in LINE_STATUS) (data = { status: act }), (what = `${l.name}: ${LINE_STATUS[act as keyof typeof LINE_STATUS]}`);
  else redirect(`/staff/orders/${l.orderId}`);
  await db.orderLine.update({ where: { id: l.id }, data });
  await log(l.orderId, me.name, act === "hold" || act === "rush" || act === "alteration" ? `${l.name}: ${what}` : what);
  revalidatePath(`/staff/orders/${l.orderId}`);
  redirect(`/staff/orders/${l.orderId}`);
}

export async function updateLine(fd: FormData) {
  const me = await requireStaff(can.orders);
  const l = await lineOf(text(fd, "lineId", 40));
  if (!l) redirect("/staff/orders");
  const num = (k: string, max: number) => Math.min(max, Math.max(0, Math.round(Number(fd.get(k)) || 0)));
  const date = text(fd, "deliveryDate", 10);
  const m: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (k.startsWith("m_") && String(v).trim()) m[k.slice(2).slice(0, 60)] = String(v).trim().slice(0, 40);
  await db.orderLine.update({
    where: { id: l.id },
    data: {
      description: text(fd, "description", 500) || null,
      notes: text(fd, "notes", 2000) || null,
      qty: Math.max(1, num("qty", 500)),
      price: num("price", 10_000_000),
      deliveryDate: isoDate.safeParse(date).success ? dayDate(date) : l.deliveryDate,
      measurements: JSON.stringify(m),
    },
  });
  await log(l.orderId, me.name, `${l.name}: details updated`);
  redirect(`/staff/orders/${l.orderId}`);
}

export async function addPayment(fd: FormData) {
  const me = await requireStaff(can.billing);
  const orderId = text(fd, "orderId", 40);
  const amount = Math.round(Number(fd.get("amount")));
  const mode = text(fd, "mode", 10);
  const back = text(fd, "back", 80).startsWith("/staff/") ? text(fd, "back", 80) : `/staff/orders/${orderId}`;
  const bal = (await balances([orderId])).get(orderId);
  if (!bal || !Number.isFinite(amount) || amount <= 0 || amount > bal.due) redirect(`${back}?error=amount`);
  await db.payment.create({
    data: { orderId, amount, mode: mode in PAY_MODES ? mode : "cash", note: text(fd, "note", 200) || null, createdBy: me.name },
  });
  await log(orderId, me.name, `Payment received ₹${amount} (${PAY_MODES[mode as keyof typeof PAY_MODES] ?? "Cash"})`);
  revalidatePath("/staff/billing");
  redirect(`${back}?saved=1`);
}

export async function assignTask(fd: FormData) {
  const me = await requireStaff(can.assign);
  const task = await db.staffTask.findUnique({ where: { id: text(fd, "taskId", 40) }, include: { line: true } });
  if (!task || task.status === "done") redirect("/staff/tasks");
  const staffId = text(fd, "staffId", 40);
  const who = staffId ? await db.staff.findFirst({ where: { id: staffId, isActive: true }, select: { id: true, name: true } }) : null;
  await db.staffTask.update({
    where: { id: task.id },
    data: { assignedToId: who?.id ?? null, vendorId: null, dueOn: null, status: who ? (task.status === "in_progress" ? "in_progress" : "assigned") : "pending" },
  });
  await log(task.line.orderId, me.name, `${task.line.name} · ${task.name}: ${who ? `assigned to ${who.name}` : "unassigned"}`);
  redirect(text(fd, "back", 80).startsWith("/staff/") ? text(fd, "back", 80) : "/staff/tasks");
}

/** Start / finish / reopen a task. The person it is assigned to, or anyone who can assign. */
export async function taskAction(fd: FormData) {
  const me = await requireStaff();
  const task = await db.staffTask.findUnique({ where: { id: text(fd, "taskId", 40) }, include: { line: { include: { tasks: true } } } });
  const back = text(fd, "back", 80).startsWith("/staff/") ? text(fd, "back", 80) : "/staff/tasks";
  if (!task) redirect(back);
  if (task.assignedToId !== me.id && !can.assign(me.role)) redirect(back);
  const act = text(fd, "act", 10);
  const line = task.line;
  const before = line.tasks.filter((t) => t.seq < task.seq && t.status !== "done");
  if (act === "start") {
    if (task.status === "done" || before.length) redirect(`${back}?error=wait`);
    await db.staffTask.update({ where: { id: task.id }, data: { status: "in_progress", startedAt: new Date(), assignedToId: task.assignedToId ?? me.id } });
    if (line.status === "new") await db.orderLine.update({ where: { id: line.id }, data: { status: "current" } });
    await log(line.orderId, me.name, `${line.name} · ${task.name}: started`);
  } else if (act === "done") {
    if (task.status === "done" || before.length) redirect(`${back}?error=wait`);
    await db.staffTask.update({ where: { id: task.id }, data: { status: "done", doneAt: new Date(), startedAt: task.startedAt ?? new Date(), assignedToId: task.assignedToId ?? me.id } });
    const left = line.tasks.filter((t) => t.id !== task.id && t.status !== "done").length;
    if (!left && ["new", "current"].includes(line.status)) await db.orderLine.update({ where: { id: line.id }, data: { status: "ready" } });
    else if (line.status === "new") await db.orderLine.update({ where: { id: line.id }, data: { status: "current" } });
    await log(line.orderId, me.name, `${line.name} · ${task.name}: done${left ? "" : " — all steps finished"}`);
  } else if (act === "reopen" && can.assign(me.role)) {
    await db.staffTask.update({ where: { id: task.id }, data: { status: task.assignedToId ? "assigned" : "pending", doneAt: null } });
    if (line.status === "ready") await db.orderLine.update({ where: { id: line.id }, data: { status: "current" } });
    await log(line.orderId, me.name, `${line.name} · ${task.name}: reopened`);
  }
  redirect(back);
}

/** Copy a website order or home-visit booking into the staff order list (once). */
export async function addFromWebsite(fd: FormData) {
  const me = await requireStaff(can.incoming);
  const kind = text(fd, "kind", 20);
  const id = text(fd, "id", 40);
  const ref = `${kind}:${id}`;
  const existing = await db.staffOrder.findUnique({ where: { sourceRef: ref } });
  if (existing) redirect(`/staff/orders/${existing.id}`);

  let c: { name: string; phone: string; address: string | null };
  let lines: { name: string; qty: number; price: number }[];
  let notes: string | null;
  let paid = 0;
  if (kind === "website") {
    const o = await db.order.findUnique({ where: { id }, include: { items: true } });
    if (!o) redirect("/staff/incoming");
    let a: Record<string, string> = {};
    try {
      a = JSON.parse(o.shippingAddress);
    } catch {}
    c = { name: a.fullName || o.email, phone: normPhone(o.phone) || "0000000000", address: [a.line1, a.line2, a.city, a.state, a.pincode].filter(Boolean).join(", ") || null };
    lines = o.items.map((i) => ({ name: i.name, qty: i.qty, price: i.unitPrice }));
    notes = [`Website order ${o.orderNumber}`, o.notes].filter(Boolean).join("\n");
    paid = o.paymentStatus === "paid" ? o.total : 0;
  } else if (kind === "home_visit") {
    const b = await db.homeVisitBooking.findUnique({ where: { id }, include: { items: true } });
    if (!b) redirect("/staff/incoming");
    c = { name: b.name, phone: normPhone(b.phone) || "0000000000", address: [b.address, b.city, b.pincode].filter(Boolean).join(", ") || null };
    lines = b.items.map((i) => ({ name: i.title, qty: i.qty, price: i.price }));
    if (!lines.length) lines = [{ name: "Home visit", qty: 1, price: 0 }];
    notes = [`Home visit: ${b.preferredDate ?? ""} ${b.preferredTime ?? ""}`.trim(), b.message].filter(Boolean).join("\n");
  } else redirect("/staff/incoming");

  const client = await db.client.upsert({ where: { phone: c.phone }, create: { ...c }, update: {} });
  const order = await db.staffOrder.create({
    data: {
      clientId: client.id,
      source: kind === "website" ? "Website" : "Home visit",
      sourceRef: ref,
      notes,
      createdBy: me.name,
      lines: { create: lines.map((l) => ({ name: l.name, qty: l.qty, price: l.price })) },
      logs: { create: { who: me.name, action: `Added from ${kind === "website" ? "website order" : "home visit"}` } },
    },
  });
  if (paid > 0) await db.payment.create({ data: { orderId: order.id, amount: paid, mode: "upi", note: "Paid on website", createdBy: me.name } });
  redirect(`/staff/orders/${order.id}`);
}


/** Give a work step to an outside vendor (outsourcing) with a return date. */
export async function outsourceTask(fd: FormData) {
  const me = await requireStaff(can.assign);
  const task = await db.staffTask.findUnique({ where: { id: text(fd, "taskId", 40) }, include: { line: true } });
  const back = text(fd, "back", 80).startsWith("/staff/") ? text(fd, "back", 80) : "/staff/tasks";
  if (!task || task.status === "done") redirect(back);
  const vendor = await db.vendor.findFirst({ where: { id: text(fd, "vendorId", 40), isActive: true } });
  const due = /^\d{4}-\d{2}-\d{2}$/.test(text(fd, "dueOn", 10)) ? dayDate(text(fd, "dueOn", 10)) : null;
  await db.staffTask.update({
    where: { id: task.id },
    data: vendor ? { vendorId: vendor.id, dueOn: due, assignedToId: null, status: "assigned" } : { vendorId: null, dueOn: null, status: "pending" },
  });
  await log(task.line.orderId, me.name, `${task.line.name} · ${task.name}: ${vendor ? `outsourced to ${vendor.name}` : "outsourcing cancelled"}`);
  redirect(back);
}

/** Add a material to buy for a garment, or update a sourcing row's status. */
export async function addSourcing(fd: FormData) {
  await requireStaff(can.sourcing);
  const lineId = text(fd, "lineId", 40);
  const material = text(fd, "material", 200);
  const back = text(fd, "back", 80).startsWith("/staff/") ? text(fd, "back", 80) : "/staff/sourcing";
  const line = await db.orderLine.findUnique({ where: { id: lineId }, select: { id: true } });
  if (!line || !material) redirect(back);
  const due = /^\d{4}-\d{2}-\d{2}$/.test(text(fd, "dueOn", 10)) ? dayDate(text(fd, "dueOn", 10)) : null;
  const v = text(fd, "vendorId", 40);
  await db.sourcingItem.create({ data: { lineId, material, dueOn: due, vendorId: v ? (await db.vendor.findUnique({ where: { id: v }, select: { id: true } }))?.id ?? null : null } });
  await db.orderLine.update({ where: { id: lineId }, data: { sourcingRequired: true } });
  redirect(back);
}

export async function setSourcing(fd: FormData) {
  await requireStaff(can.sourcing);
  const st = text(fd, "status", 10);
  if (["needed", "ordered", "received"].includes(st)) await db.sourcingItem.updateMany({ where: { id: text(fd, "id", 40) }, data: { status: st } });
  const back = text(fd, "back", 80);
  redirect(back.startsWith("/staff/") ? back : "/staff/sourcing");
}
