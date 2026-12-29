import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can } from "@/lib/staff/shared";
import { balances } from "@/lib/staff/data";
import { rupees, showDay, todayIST } from "@/lib/staff/format";
import { Tile, Pill, Tabs } from "@/components/staff/ui";

const remind = (o: { number: number; client: { name: string; phone: string } }, due: number) =>
  `https://wa.me/91${o.client.phone}?text=${encodeURIComponent(`Hello ${o.client.name}, a gentle reminder: ${rupees(due)} is pending for order #${o.number}. You can pay by UPI/cash at the shop. Thank you!`)}`;

export default async function Billing({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  await requireStaff(can.billing);
  const view = ["paid", "all"].includes((await searchParams).v ?? "") ? (await searchParams).v! : "pending";
  const [orders, bal, todayPay] = await Promise.all([
    db.staffOrder.findMany({ orderBy: { createdAt: "desc" }, take: 400, include: { client: true, lines: { where: { status: { not: "cancelled" } }, select: { deliveryDate: true } } } }),
    balances(),
    db.payment.aggregate({ _sum: { amount: true }, where: { createdAt: { gte: new Date(`${todayIST()}T00:00:00+05:30`) } } }),
  ]);
  const all = [...bal.values()];
  const total = all.reduce((s, b) => s + b.total, 0), paid = all.reduce((s, b) => s + b.paid, 0);
  const rows = orders.map((o) => ({ o, b: bal.get(o.id) ?? { total: 0, paid: 0, due: 0 } })).filter(({ b }) => (view === "pending" ? b.due > 0 : view === "paid" ? b.total > 0 && b.due === 0 : true));
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-brand-dark">Billing</h1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Today's revenue" value={rupees(todayPay._sum.amount ?? 0)} tone="!bg-sky-50" />
        <Tile label="Received" value={rupees(paid)} tone="!bg-green-50" />
        <Tile label="Pending" value={rupees(Math.max(0, total - paid))} tone="!bg-red-50" />
        <Tile label="Total billed" value={rupees(total)} tone="!bg-violet-50" />
      </div>
      <Tabs tabs={[["pending", "Pending payment"], ["paid", "Paid"], ["all", "All"]]} active={view} hrefFor={(k) => `/staff/billing?v=${k}`} />
      <ul className="space-y-2 lg:hidden">
        {!rows.length && <li className="rounded-xl border border-line bg-white p-8 text-center text-sm text-faint">Nothing here.</li>}
        {rows.map(({ o, b }) => (
          <li key={o.id} className="rounded-xl border border-line bg-white p-4 text-sm">
            <div className="flex items-start justify-between gap-3"><Link href={`/staff/orders/${o.id}`} className="min-w-0 font-bold">#{o.number} · {o.client.name}</Link><b className={b.due ? "text-brand" : "text-green-700"}>{b.due ? rupees(b.due) : b.total ? "Paid" : "No amount"}</b></div>
            <p className="text-xs text-faint">{showDay(o.createdAt)} · Total {rupees(b.total)} · Paid {rupees(b.paid)}</p>
            <div className="mt-2 flex gap-4 font-semibold text-brand"><Link href={`/staff/orders/${o.id}`}>Open</Link><Link href={`/staff/orders/${o.id}/invoice`}>Invoice</Link>{b.due > 0 && <a href={remind(o, b.due)} target="_blank" rel="noreferrer" className="text-green-700">Remind on WhatsApp</a>}</div>
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto rounded-xl border border-line bg-white lg:block">
        <table className="w-full min-w-[680px] text-sm">
          <thead className="bg-soft text-left text-xs uppercase text-faint"><tr><th className="p-3">Invoice</th><th>Client</th><th>Date</th><th>Total</th><th>Paid</th><th>Balance</th><th>Status</th><th /></tr></thead>
          <tbody>
            {!rows.length && <tr><td colSpan={8} className="p-8 text-center text-faint">Nothing here.</td></tr>}
            {rows.map(({ o, b }) => (
              <tr key={o.id} className="border-t border-line">
                <td className="p-3 font-semibold"><Link href={`/staff/orders/${o.id}`} className="text-brand">#{o.number}</Link></td>
                <td>{o.client.name}<span className="block text-xs text-faint">{o.client.phone}</span></td>
                <td>{showDay(o.createdAt)}</td><td>{rupees(b.total)}</td><td>{rupees(b.paid)}</td><td className={b.due ? "font-bold text-brand" : ""}>{rupees(b.due)}</td>
                <td>{b.total === 0 ? <Pill>No amount</Pill> : b.due === 0 ? <Pill tone="bg-green-100 text-green-700">Paid</Pill> : b.paid > 0 ? <Pill tone="bg-amber-100 text-amber-700">Partially received</Pill> : <Pill tone="bg-red-100 text-red-700">Unpaid</Pill>}</td>
                <td className="pr-3 text-xs"><Link href={`/staff/orders/${o.id}/invoice`} className="font-semibold text-brand">Invoice</Link>{b.due > 0 && <> · <a href={remind(o, b.due)} target="_blank" rel="noreferrer" className="font-semibold text-green-700">Remind</a></>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
