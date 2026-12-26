import "server-only";
import { db } from "@/lib/db";
import { DEFAULT_TASKS, parseList } from "./shared";

export type Shop = {
  name: string;
  legalName: string;
  address: string;
  phone: string;
  gst: string;
  terms: string;
  tasks: string[];
  capacity: number;
  /** attendance location: check-in only works within geoRadius metres of this point */
  geoLat: number;
  geoLng: number;
  geoRadius: number;
  geoRequired: boolean;
};

/** Shop details used on invoices, plus the master list of work steps. Stored in the Setting table. */
export async function getShop(): Promise<Shop> {
  let v: Partial<Shop> = {};
  try {
    const row = await db.setting.findUnique({ where: { key: "staff_shop" } });
    if (row) v = JSON.parse(row.value);
  } catch {}
  return {
    name: v.name || "Call My Tailor",
    legalName: v.legalName || "",
    address: v.address || "",
    phone: v.phone || "",
    gst: v.gst || "",
    terms: v.terms ?? "Order confirmation is processed only after advance payment.",
    capacity: Number.isFinite(v.capacity) && Number(v.capacity) > 0 ? Math.round(Number(v.capacity)) : 10,
    geoLat: Number.isFinite(v.geoLat) ? Number(v.geoLat) : 28.523457,
    geoLng: Number.isFinite(v.geoLng) ? Number(v.geoLng) : 77.234255,
    geoRadius: Number.isFinite(v.geoRadius) && Number(v.geoRadius) > 0 ? Math.round(Number(v.geoRadius)) : 100,
    geoRequired: v.geoRequired !== false,
    tasks: Array.isArray(v.tasks) && v.tasks.length ? v.tasks.map(String) : DEFAULT_TASKS,
  };
}

export async function saveShop(v: Shop) {
  const value = JSON.stringify(v);
  await db.setting.upsert({ where: { key: "staff_shop" }, create: { key: "staff_shop", value }, update: { value } });
}

type LineLike = { price: number; qty: number; status: string };
export const lineTotal = (l: LineLike) => (l.status === "cancelled" ? 0 : l.price * l.qty);

/** total billed / received / balance for every order, keyed by order id. */
export async function balances(orderIds?: string[]) {
  const where = orderIds ? { orderId: { in: orderIds } } : {};
  const [lines, pays, orders] = await Promise.all([
    db.orderLine.findMany({ where, select: { orderId: true, price: true, qty: true, status: true } }),
    db.payment.groupBy({ by: ["orderId"], where, _sum: { amount: true } }),
    db.staffOrder.findMany({ where: orderIds ? { id: { in: orderIds }, discount: { gt: 0 } } : { discount: { gt: 0 } }, select: { id: true, discount: true } }),
  ]);
  const m = new Map<string, { total: number; paid: number; due: number }>();
  for (const l of lines) {
    const x = m.get(l.orderId) ?? { total: 0, paid: 0, due: 0 };
    x.total += lineTotal(l);
    m.set(l.orderId, x);
  }
  for (const p of pays) {
    const x = m.get(p.orderId) ?? { total: 0, paid: 0, due: 0 };
    x.paid = p._sum.amount ?? 0;
    m.set(p.orderId, x);
  }
  for (const o of orders) {
    const x = m.get(o.id);
    if (x) x.total = Math.max(0, x.total - o.discount); // the discount comes off the whole bill
  }
  for (const x of m.values()) x.due = Math.max(0, x.total - x.paid);
  return m;
}

export const parseTaskNames = parseList;
