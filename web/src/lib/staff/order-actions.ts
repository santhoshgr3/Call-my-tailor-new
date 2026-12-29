"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireStaff } from "./auth";
import { orderHref, orderScope } from "./access";
import { addParam, can, normPhone, parseList, parseSteps, parseMap, PAY_MODES, LINE_STATUS, FITS, toNum, toInches, fromInches } from "./shared";
import { dayDate, todayIST } from "./format";
import { getWorkers } from "./roles";
import { balances } from "./data";

const text = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const Payload = z.object({
  clientRef: z.string().max(60).optional(),
  visitId: z.string().max(40).optional(),
  name: z.string().trim().min(1).max(100),
  phone: z.string(),
  address: z.string().max(500).optional(),
  reference: z.string().max(100).optional(),
  email: z.string().max(120).optional(),
  dob: z.union([isoDate, z.literal("")]).optional(),
  heardFrom: z.string().max(40).optional(),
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
        measureNotes: z.record(z.string().max(60), z.string().max(120)).optional(),
        unit: z.enum(["in", "cm"]).optional(),
        fit: z.string().max(10).optional(),
        bodyNotes: z.string().max(300).optional(),
        trialDate: z.union([isoDate, z.literal("")]).optional(),
        sampleGiven: z.boolean().optional(),
        videoLink: z.string().max(300).optional(),
      }),
    )
    .min(1)
    .max(30),
});

async function log(orderId: string, who: string, action: string, note?: string | null) {
  await db.orderLog.create({ data: { orderId, who, action, note: note || null } });
}

/** Keeps only sensible numbers ("40", "40.5", "40 1/2"); returns null if something typed is not a number. */
function cleanMeasures(m: Record<string, string> | undefined, unit: string): Record<string, string> | null {
  const out: Record<string, string> = {};
  const max = unit === "cm" ? 400 : 160;
  for (const [k, raw] of Object.entries(m ?? {})) {
    const v = String(raw).trim();
    if (!v) continue;
    const n = toNum(v);
    if (!Number.isFinite(n) || n <= 0 || n > max) return null;
    out[k.slice(0, 60)] = v;
  }
  return out;
}

/** Notes typed next to each measurement in an edit form (fields named n_<point>). */
function formNotes(fd: FormData) {
  const out: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (k.startsWith("n_") && String(v).trim()) out[k.slice(2, 62)] = String(v).trim().slice(0, 120);
  return JSON.stringify(out);
}

/** Remember the client's body measurements (in inches) so the next order starts pre-filled. */
async function rememberProfile(clientId: string, m: Record<string, string>, unit: string) {
  const entries = Object.entries(m);
  if (!entries.length) return;
  const c = await db.client.findUnique({ where: { id: clientId }, select: { profile: true } });
  const profile: Record<string, string> = parseMap(c?.profile);
  for (const [k, v] of entries) profile[k] = String(fromInches(toInches(toNum(v), unit), "in"));
  profile._on = new Date().toISOString().slice(0, 10);
  await db.client.update({ where: { id: clientId }, data: { profile: JSON.stringify(profile) } });
}

export async function createOrder(fd: FormData) {
  const me = await requireStaff(can.takeOrders);
  let p: z.infer<typeof Payload>;
  try {
    p = Payload.parse(JSON.parse(String(fd.get("payload") ?? "{}")));
  } catch {
    redirect("/staff/orders/new?error=1");
  }
  const again = (code: string) => `/staff/orders/new?error=${code}${p.visitId ? `&visit=${encodeURIComponent(p.visitId)}` : ""}`;
  // The same form sent twice (double tap, or a retry after the signal dropped) opens the order already made.
  const ref = p.clientRef && /^[\w-]{16,60}$/.test(p.clientRef) ? p.clientRef : null;
  const sentBefore = async () => (ref ? db.staffOrder.findFirst({ where: { clientRef: ref, takenById: me.id }, select: { id: true } }) : null);
  const dup = await sentBefore();
  if (dup) redirect(`${orderHref(me.role, dup.id)}?new=1`);

  const phone = normPhone(p.phone);
  if (!phone) redirect(again("phone"));
  if ((p.advance ?? 0) > p.lines.reduce((s, l) => s + l.price * l.qty, 0)) redirect(again("advance"));

  const cleaned = p.lines.map((l) => cleanMeasures(l.measurements, l.unit ?? "in"));
  if (cleaned.some((c) => c === null)) redirect(again("measure"));

  // Taken on a visit: only the person it was given to (or the office) can use it.
  const visit = p.visitId ? await db.appointment.findFirst({ where: { id: p.visitId, ...(can.orders(me.role) ? {} : { assignedToId: me.id }) } }) : null;
  const visitRef = visit?.bookingId ? `home_visit:${visit.bookingId}` : null;
  const sourceRef = visitRef && !(await db.staffOrder.findUnique({ where: { sourceRef: visitRef }, select: { id: true } })) ? visitRef : null;

  const client = await db.client.upsert({
    where: { phone },
    create: { phone, name: p.name, address: p.address || null, email: p.email?.trim() || null, dob: p.dob || null, heardFrom: p.heardFrom || null },
    update: { name: p.name, ...(p.address ? { address: p.address } : {}), ...(p.email?.trim() ? { email: p.email.trim() } : {}), ...(p.dob ? { dob: p.dob } : {}), ...(p.heardFrom ? { heardFrom: p.heardFrom } : {}) },
  });

  const typeIds = [...new Set(p.lines.map((l) => l.productTypeId).filter(Boolean) as string[])];
  const types = await db.productType.findMany({ where: { id: { in: typeIds } } });
  const typeById = new Map(types.map((t) => [t.id, t]));

  const advance = p.advance ?? 0;
  const advanceMode = p.advanceMode && p.advanceMode in PAY_MODES ? p.advanceMode : "cash";
  const order = await db.staffOrder.create({
    data: {
      clientId: client.id,
      clientRef: ref,
      sourceRef,
      takenById: me.id,
      ...(advance > 0 ? { payments: { create: { amount: advance, mode: advanceMode, note: "Advance", createdBy: me.name, receivedById: me.id } } } : {}),
      source: p.source || "shop",
      reference: p.reference || null,
      notes: p.notes || null,
      createdBy: me.name,
      lines: {
        create: p.lines.map((l, idx) => {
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
            measurements: JSON.stringify(cleaned[idx]),
            measureNotes: JSON.stringify(l.measureNotes ?? {}),
            unit: l.unit ?? "in",
            fit: l.fit && l.fit in FITS ? l.fit : null,
            bodyNotes: l.bodyNotes?.trim() || null,
            trialDate: l.trialDate ? dayDate(l.trialDate) : null,
            sampleGiven: !!l.sampleGiven,
            videoLink: /^https?:\/\//i.test(l.videoLink?.trim() ?? "") ? l.videoLink!.trim() : null,
            measuredBy: Object.keys(cleaned[idx] ?? {}).length ? me.name : null,
            measuredOn: Object.keys(cleaned[idx] ?? {}).length ? new Date() : null,
            tasks: { create: steps.map((s, i) => ({ name: s.name, seq: i + 1, rate: s.rate })) },
          };
        }),
      },
      logs: { create: [{ who: me.name, action: "Order created" }, ...(advance > 0 ? [{ who: me.name, action: `Advance received ₹${advance}` }] : [])] },
    },
  }).catch(async (e) => {
    const other = (e as { code?: string }).code === "P2002" ? await sentBefore() : null;
    if (other) redirect(`${orderHref(me.role, other.id)}?new=1`);
    throw e;
  });

  if (visit) {
    await db.appointment.update({ where: { id: visit.id }, data: { status: "done", orderId: order.id } });
    if (visit.bookingId) await db.homeVisitBooking.updateMany({ where: { id: visit.bookingId, status: { in: ["new", "confirmed"] } }, data: { status: "visited" } });
  }

  for (const [i, l] of p.lines.entries()) await rememberProfile(client.id, cleaned[i] ?? {}, l.unit ?? "in");

  // garments that need material to be arranged get a sourcing to-do
  const made = await db.orderLine.findMany({ where: { orderId: order.id, sourcingRequired: true }, select: { id: true, name: true, deliveryDate: true } });
  if (made.length) {
    await db.sourcingItem.createMany({
      data: made.map((l) => ({ lineId: l.id, material: `Material for ${l.name}`, dueOn: l.deliveryDate ? new Date(l.deliveryDate.getTime() - 3 * 864e5) : null })),
    });
  }

  redirect(`${orderHref(me.role, order.id)}?new=1`);
}

/** Field staff correct the measurements or notes of an order they took, until the workshop starts on it. */
export async function fixMyLine(fd: FormData) {
  const me = await requireStaff(can.takeOrders);
  const l = await db.orderLine.findFirst({ where: { id: text(fd, "lineId", 40), order: orderScope(me) }, include: { order: { select: { clientId: true } } } });
  if (!l) redirect("/staff/my-orders");
  const back = orderHref(me.role, l.orderId);
  if (l.status !== "new") redirect(`${back}?error=started`);
  const raw: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (k.startsWith("m_") && String(v).trim()) raw[k.slice(2).slice(0, 60)] = String(v).trim().slice(0, 40);
  const m = cleanMeasures(raw, l.unit);
  if (!m) redirect(`${back}?error=measure`);
  const changed = JSON.stringify(m) !== l.measurements;
  await db.orderLine.update({
    where: { id: l.id },
    data: { measurements: JSON.stringify(m), measureNotes: formNotes(fd), notes: text(fd, "notes", 2000) || null, ...(changed ? { measuredBy: me.name, measuredOn: new Date() } : {}) },
  });
  if (changed) await rememberProfile(l.order.clientId, m, l.unit);
  await log(l.orderId, me.name, `${l.name}: ${changed ? "measurements corrected" : "notes updated"}`);
  redirect(`${back}?saved=1`);
}

/** What an order item takes over from a product: its link, delivery date and work steps. */
const fromType = (t: { id: string; leadDays: number; tasks: string }) => ({
  productTypeId: t.id,
  deliveryDate: dayDate(todayIST(t.leadDays)),
  tasks: { create: parseSteps(t.tasks).map((s, i) => ({ name: s.name, seq: i + 1, rate: s.rate })) },
});

/** One more product on an order that already exists. */
export async function addLine(fd: FormData) {
  const me = await requireStaff(can.orders);
  const o = await db.staffOrder.findUnique({ where: { id: text(fd, "orderId", 40) }, include: { client: { select: { profile: true } } } });
  if (!o) redirect("/staff/orders");
  const t = await db.productType.findUnique({ where: { id: text(fd, "productTypeId", 40) } });
  const name = text(fd, "name", 100) || t?.name;
  if (!name) redirect(`/staff/orders/${o.id}?error=item`);
  const typed = text(fd, "price", 12);
  const price = typed ? Math.round(Number(typed)) : (t?.price ?? 0);
  if (!Number.isFinite(price) || price < 0 || price > 10_000_000) redirect(`/staff/orders/${o.id}?error=item`);
  const date = text(fd, "deliveryDate", 10);
  // the measurements we already have for this customer
  const known = parseMap(o.client.profile);
  const m = Object.fromEntries(parseList(t?.measurements).filter((k) => known[k]).map((k) => [k, known[k]]));
  const line = await db.orderLine.create({
    data: {
      orderId: o.id,
      name,
      qty: Math.min(500, Math.max(1, Math.round(Number(fd.get("qty"))) || 1)),
      price,
      measurements: JSON.stringify(m),
      ...(t ? fromType(t) : {}),
      ...(isoDate.safeParse(date).success ? { deliveryDate: dayDate(date) } : {}),
    },
  });
  await log(o.id, me.name, `${line.name} added to the order`);
  revalidatePath("/staff/billing");
  redirect(`/staff/orders/${o.id}?saved=1`);
}

/** Connect an item (usually from the website) to a product, so it gets measurements and work steps. */
export async function linkProduct(fd: FormData) {
  const me = await requireStaff(can.orders);
  const l = await lineOf(text(fd, "lineId", 40));
  const t = await db.productType.findUnique({ where: { id: text(fd, "productTypeId", 40) } });
  if (!l) redirect("/staff/orders");
  if (!t) redirect(`/staff/orders/${l.orderId}?error=item`);
  const x = fromType(t);
  await db.orderLine.update({
    where: { id: l.id },
    data: { productTypeId: t.id, deliveryDate: l.deliveryDate ?? x.deliveryDate, price: l.price || t.price, ...(l.tasks.length ? {} : { tasks: x.tasks }) },
  });
  await log(l.orderId, me.name, `${l.name}: set up as ${t.name}`);
  redirect(`/staff/orders/${l.orderId}?saved=1`);
}

/** Gives every waiting step to the person whose work role covers it and who has the least open work. */
export async function autoAssign(fd: FormData) {
  const me = await requireStaff(can.assign);
  const lineId = text(fd, "lineId", 40);
  const back = text(fd, "back", 80).startsWith("/staff/") ? text(fd, "back", 80) : "/staff/tasks";
  const [tasks, workers, load] = await Promise.all([
    db.staffTask.findMany({
      where: { ...(lineId ? { lineId } : {}), status: "pending", assignedToId: null, vendorId: null, line: { status: { in: ["new", "current"] }, hold: false } },
      orderBy: [{ line: { deliveryDate: { sort: "asc", nulls: "last" } } }, { seq: "asc" }],
      take: 200,
      include: { line: { select: { name: true, orderId: true } } },
    }),
    getWorkers(),
    db.staffTask.groupBy({ by: ["assignedToId"], where: { assignedToId: { not: null }, status: { not: "done" }, line: { status: { notIn: ["cancelled", "delivered"] } } }, _count: true }),
  ]);
  const open = new Map(load.map((x) => [x.assignedToId, x._count]));
  const plan: { t: (typeof tasks)[number]; w: { id: string; name: string } }[] = [];
  for (const t of tasks) {
    const w = workers.filter((x) => x.steps.includes(t.name)).sort((a, b) => (open.get(a.id) ?? 0) - (open.get(b.id) ?? 0))[0];
    if (!w) continue;
    open.set(w.id, (open.get(w.id) ?? 0) + 1);
    plan.push({ t, w });
  }
  if (!plan.length) redirect(addParam(back, "error", tasks.length ? "noworker" : "nothing"));
  await db.$transaction([
    ...workers.flatMap((w) => {
      const ids = plan.filter((p) => p.w.id === w.id).map((p) => p.t.id);
      return ids.length ? [db.staffTask.updateMany({ where: { id: { in: ids }, status: "pending", assignedToId: null }, data: { assignedToId: w.id, status: "assigned" } })] : [];
    }),
    db.orderLog.createMany({ data: plan.map(({ t, w }) => ({ orderId: t.line.orderId, who: me.name, action: `${t.line.name} · ${t.name}: assigned to ${w.name}` })) }),
  ]);
  redirect(addParam(back, "given", `${plan.length}-${tasks.length}`));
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
  else if (Object.hasOwn(LINE_STATUS, act)) (data = { status: act, deliveredAt: act === "delivered" ? new Date() : null }), (what = `${l.name}: ${LINE_STATUS[act as keyof typeof LINE_STATUS]}`);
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
  const raw: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (k.startsWith("m_") && String(v).trim()) raw[k.slice(2).slice(0, 60)] = String(v).trim().slice(0, 40);
  const unit = text(fd, "unit", 2) === "cm" ? "cm" : "in";
  const m = cleanMeasures(raw, unit);
  if (!m) redirect(`/staff/orders/${l.orderId}?error=measure`);
  const fit = text(fd, "fit", 10);
  const trial = text(fd, "trialDate", 10);
  const changed = JSON.stringify(m) !== l.measurements || unit !== l.unit;
  const order = await db.staffOrder.findUnique({ where: { id: l.orderId }, select: { clientId: true } });
  await db.orderLine.update({
    where: { id: l.id },
    data: {
      description: text(fd, "description", 500) || null,
      notes: text(fd, "notes", 2000) || null,
      qty: Math.max(1, num("qty", 500)),
      price: num("price", 10_000_000),
      deliveryDate: isoDate.safeParse(date).success ? dayDate(date) : l.deliveryDate,
      measurements: JSON.stringify(m),
      measureNotes: formNotes(fd),
      unit,
      fit: fit in FITS ? fit : null,
      bodyNotes: text(fd, "bodyNotes", 300) || null,
      trialDate: isoDate.safeParse(trial).success ? dayDate(trial) : null,
      sampleGiven: fd.get("sampleGiven") === "on",
      customizations: JSON.stringify(text(fd, "customizations", 3000).split("\n").map((c) => c.trim().slice(0, 200)).filter(Boolean).slice(0, 30)),
      videoLink: /^https?:\/\//i.test(text(fd, "videoLink", 300)) ? text(fd, "videoLink", 300) : null,
      ...(changed ? { measuredBy: me.name, measuredOn: new Date() } : {}),
    },
  });
  if (changed && order) await rememberProfile(order.clientId, m, unit);
  await log(l.orderId, me.name, `${l.name}: details updated`);
  redirect(`/staff/orders/${l.orderId}`);
}

/** Rupees off the whole bill (can't be more than the bill, and can't go below what is already paid). */
export async function setDiscount(fd: FormData) {
  const me = await requireStaff(can.billing);
  const orderId = text(fd, "orderId", 40);
  const o = await db.staffOrder.findUnique({ where: { id: orderId }, select: { discount: true } });
  if (!o) redirect("/staff/orders");
  const want = Math.round(Number(fd.get("discount")));
  const bal = (await balances([orderId])).get(orderId) ?? { total: 0, paid: 0, due: 0 };
  const gross = bal.total + o.discount;
  if (!Number.isFinite(want) || want < 0 || want > gross || gross - want < bal.paid) redirect(`/staff/orders/${orderId}?error=discount`);
  await db.staffOrder.update({ where: { id: orderId }, data: { discount: want } });
  await log(orderId, me.name, want ? `Discount set to ₹${want}` : "Discount removed");
  revalidatePath("/staff/billing");
  redirect(`/staff/orders/${orderId}?saved=1`);
}

export async function addPayment(fd: FormData) {
  const me = await requireStaff(can.takeOrders);
  const orderId = text(fd, "orderId", 40);
  if (!(await db.staffOrder.findFirst({ where: { AND: [{ id: orderId }, orderScope(me)] }, select: { id: true } }))) redirect("/staff");
  const amount = Math.round(Number(fd.get("amount")));
  const mode = text(fd, "mode", 10);
  const back = text(fd, "back", 80).startsWith("/staff/") ? text(fd, "back", 80) : orderHref(me.role, orderId);
  const bal = (await balances([orderId])).get(orderId);
  if (!bal || !Number.isFinite(amount) || amount <= 0 || amount > bal.due) redirect(`${back}?error=amount`);
  await db.payment.create({
    data: { orderId, amount, mode: mode in PAY_MODES ? mode : "cash", note: text(fd, "note", 200) || null, createdBy: me.name, receivedById: me.id },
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
    if (task.status === "done" || before.length) redirect(addParam(back, "error", "wait"));
    await db.staffTask.update({ where: { id: task.id }, data: { status: "in_progress", startedAt: new Date(), assignedToId: task.assignedToId ?? me.id } });
    if (line.status === "new") await db.orderLine.update({ where: { id: line.id }, data: { status: "current" } });
    await log(line.orderId, me.name, `${line.name} · ${task.name}: started`);
  } else if (act === "done") {
    if (task.status === "done" || before.length) redirect(addParam(back, "error", "wait"));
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
  // items with the same name as one of our products get its measurements, dates and work steps
  const types = await db.productType.findMany();
  const typeOf = (name: string) => types.find((t) => t.name.toLowerCase() === name.trim().toLowerCase());
  const order = await db.staffOrder.create({
    data: {
      clientId: client.id,
      source: kind === "website" ? "Website" : "Home visit",
      sourceRef: ref,
      notes,
      createdBy: me.name,
      takenById: me.id,
      lines: {
        create: lines.map((l) => {
          const t = typeOf(l.name);
          return { name: l.name, qty: l.qty, price: l.price, ...(t ? fromType(t) : {}) };
        }),
      },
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
