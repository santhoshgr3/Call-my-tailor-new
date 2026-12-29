import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can } from "@/lib/staff/shared";
import { getShop } from "@/lib/staff/data";
import { dayDate, todayIST, showDay } from "@/lib/staff/format";
import { Pill } from "@/components/staff/ui";
import { Card, Field, inputCls, SubmitButton } from "@/components/admin/ui";

/** "Can we take N more pieces for this date?" — compares booked pieces with the daily capacity. */
export default async function Availability({ searchParams }: { searchParams: Promise<{ date?: string; qty?: string }> }) {
  const me = await requireStaff(can.availability);
  const sp = await searchParams;
  const shop = await getShop();
  const today = todayIST();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date! : todayIST(7);
  const qty = Math.min(200, Math.max(1, Math.round(Number(sp.qty)) || 1));
  const rows = await db.orderLine.groupBy({
    by: ["deliveryDate"],
    where: { status: { in: ["new", "current", "ready", "out"] }, deliveryDate: { gte: dayDate(today), lte: dayDate(todayIST(30)) } },
    _sum: { qty: true },
  });
  const booked = new Map(rows.map((r) => [r.deliveryDate!.toISOString().slice(0, 10), r._sum.qty ?? 0]));
  const chosen = booked.get(date) ?? 0;
  const free = shop.capacity - chosen;
  const ok = free >= qty;
  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold text-brand-dark">Check availability</h1>
      <Card>
        <form className="grid gap-3 sm:grid-cols-3">
          <Field label="Delivery date"><input type="date" name="date" min={today} defaultValue={date} className={inputCls} /></Field>
          <Field label="Pieces"><input type="number" name="qty" min={1} defaultValue={qty} className={inputCls} /></Field>
          <div className="flex items-end"><SubmitButton>Check</SubmitButton></div>
        </form>
        <p className={`mt-3 rounded-lg p-3 text-sm font-semibold ${ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"}`}>
          {showDay(dayDate(date))}: {chosen} of {shop.capacity} pieces booked. {ok ? `Yes — room for ${qty} more.` : free > 0 ? `Only ${free} more can be taken — try a later date.` : "Fully booked — pick another date."}
        </p>
      </Card>
      <div className="overflow-hidden rounded-xl border border-line bg-white">
        <table className="w-full text-sm">
          <thead className="bg-soft text-left text-xs uppercase text-faint"><tr><th className="p-3">Date</th><th>Booked</th><th>Free</th><th /></tr></thead>
          <tbody>
            {Array.from({ length: 21 }, (_, i) => todayIST(i)).map((d) => {
              const b = booked.get(d) ?? 0, f = shop.capacity - b;
              return (
                <tr key={d} className="border-t border-line">
                  <td className="p-3">{showDay(dayDate(d))}</td><td>{b}</td><td>{Math.max(0, f)}</td>
                  <td><Pill tone={f <= 0 ? "bg-red-100 text-red-700" : f < shop.capacity * 0.3 ? "bg-amber-100 text-amber-700" : "bg-green-100 text-green-700"}>{f <= 0 ? "Full" : f < shop.capacity * 0.3 ? "Filling up" : "Open"}</Pill></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-faint">Capacity ({shop.capacity} pieces a day) {can.settings(me.role) ? <>can be changed in <Link href="/staff/settings" className="font-semibold text-brand">Settings</Link>.</> : "is set by the Admin."}</p>
    </div>
  );
}
