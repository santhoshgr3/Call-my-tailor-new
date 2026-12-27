import Link from "next/link";
import { db } from "@/lib/db";
import { balances } from "@/lib/staff/data";
import { LINE_STATUS, type LineStatus } from "@/lib/staff/shared";
import { rupees, showDay } from "@/lib/staff/format";
import { Pill, STATUS_TONE } from "./ui";

/** Orders one person took, newest first, with what is still to be paid. */
export async function myOrders(staffId: string, take: number, q = "") {
  const num = /^#?\d{1,8}$/.test(q) ? Number(q.replace("#", "")) : null;
  const digits = q.replace(/\D/g, "");
  const orders = await db.staffOrder.findMany({
    where: {
      takenById: staffId,
      ...(q ? { OR: [{ client: { name: { contains: q, mode: "insensitive" as const } } }, ...(digits ? [{ client: { phone: { contains: digits } } }] : []), ...(num ? [{ number: num }] : [])] } : {}),
    },
    orderBy: { createdAt: "desc" }, take,
    include: { client: { select: { name: true } }, lines: { orderBy: { createdAt: "asc" }, select: { name: true, qty: true, status: true, deliveryDate: true } } },
  });
  const bal = await balances(orders.map((o) => o.id));
  return orders.map((o) => ({ ...o, bal: bal.get(o.id) ?? { total: 0, paid: 0, due: 0 } }));
}

export function MyOrderList({ orders, empty }: { orders: Awaited<ReturnType<typeof myOrders>>; empty: string }) {
  if (!orders.length) return <p className="py-6 text-center text-sm text-faint">{empty}</p>;
  return (
    <ul className="space-y-2">
      {orders.map((o) => {
        const live = o.lines.filter((l) => l.status !== "cancelled");
        const statuses = [...new Set((live.length ? live : o.lines).map((l) => l.status))];
        const next = live.filter((l) => l.status !== "delivered").map((l) => l.deliveryDate).filter(Boolean).sort((a, b) => a!.getTime() - b!.getTime())[0];
        return (
          <li key={o.id}>
            <Link href={`/staff/my-orders/${o.id}`} className="block rounded-xl border border-line bg-white p-4 hover:border-brand">
              <span className="flex items-start justify-between gap-3">
                <b className="min-w-0 truncate">#{o.number} · {o.client.name}</b>
                <span className="flex shrink-0 gap-1">{statuses.map((s) => <Pill key={s} tone={STATUS_TONE[s]}>{LINE_STATUS[s as LineStatus]}</Pill>)}</span>
              </span>
              <span className="mt-0.5 block truncate text-sm text-muted">{live.map((l) => `${l.qty > 1 ? `${l.qty} × ` : ""}${l.name}`).join(", ")}</span>
              <span className="mt-1 flex justify-between gap-2 text-xs text-faint">
                <span>{next ? `Delivery ${showDay(next)}` : ""}</span>
                {o.bal.due > 0 ? <b className="text-brand">{rupees(o.bal.due)} to collect</b> : <span className="text-green-700">Paid</span>}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
