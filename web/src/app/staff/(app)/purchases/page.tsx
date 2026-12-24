import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can } from "@/lib/staff/shared";
import { createPurchase } from "@/lib/staff/ops-actions";
import { rupees, showDay } from "@/lib/staff/format";
import { Card, Field, inputCls, SubmitButton } from "@/components/admin/ui";
import { Pill, Tabs, Tile } from "@/components/staff/ui";

const TONE: Record<string, string> = { ordered: "bg-amber-100 text-amber-700", received: "bg-green-100 text-green-700", cancelled: "bg-red-100 text-red-700" };

export default async function Purchases({ searchParams }: { searchParams: Promise<{ v?: string; error?: string }> }) {
  await requireStaff(can.purchases);
  const sp = await searchParams;
  const view = ["ordered", "received", "cancelled", "unpaid"].includes(sp.v ?? "") ? sp.v! : "all";
  const [pos, vendors, items] = await Promise.all([
    db.purchaseOrder.findMany({ orderBy: { createdAt: "desc" }, take: 200, include: { vendor: true, items: true, payments: true } }),
    db.vendor.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
    db.inventoryItem.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
  ]);
  const rows = pos.map((p) => {
    const total = p.items.reduce((s, i) => s + Math.round(i.qty * i.unitCost), 0);
    const paid = p.payments.reduce((s, x) => s + x.amount, 0);
    return { p, total, paid, due: p.status === "cancelled" ? 0 : total - paid };
  });
  const shown = rows.filter((r) => (view === "all" ? true : view === "unpaid" ? r.due > 0 : r.p.status === view));
  const payable = rows.reduce((s, r) => s + r.due, 0);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-brand-dark">Purchases</h1>
      {sp.error && <p className="text-sm font-semibold text-brand">Choose a vendor and fill at least one item with quantity.</p>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Tile label="Open orders" value={rows.filter((r) => r.p.status === "ordered").length} /><Tile label="Payable to vendors" value={rupees(payable)} tone={payable ? "!bg-red-50" : ""} /></div>
      <Tabs tabs={[["all", "All"], ["ordered", "Ordered"], ["received", "Received"], ["unpaid", "Unpaid bills"], ["cancelled", "Cancelled"]]} active={view} hrefFor={(k) => `/staff/purchases?v=${k}`} />
      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-soft text-left text-xs uppercase text-faint"><tr><th className="p-3">PO</th><th>Vendor</th><th>Date</th><th>Total</th><th>Paid</th><th>Status</th></tr></thead>
          <tbody>
            {!shown.length && <tr><td colSpan={6} className="p-8 text-center text-faint">No purchase orders.</td></tr>}
            {shown.map(({ p, total, paid }) => (
              <tr key={p.id} className="border-t border-line"><td className="p-3 font-semibold"><Link href={`/staff/purchases/${p.id}`} className="text-brand">#{p.number}</Link></td><td>{p.vendor.name}</td><td>{showDay(p.createdAt)}</td><td>{rupees(total)}</td><td>{rupees(paid)}</td><td><Pill tone={TONE[p.status]}>{p.status}</Pill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <Card>
        <h2 className="mb-3 font-bold">New purchase order</h2>
        {!vendors.length ? <p className="text-sm text-muted">Add a vendor first on the <Link href="/staff/vendors" className="font-semibold text-brand">Vendors</Link> page.</p> : (
          <form action={createPurchase} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Vendor *"><select name="vendorId" required className={inputCls}><option value="">Choose…</option>{vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></Field>
              <Field label="Expected on"><input name="expected" type="date" className={inputCls} /></Field>
              <Field label="Notes"><input name="notes" className={inputCls} /></Field>
            </div>
            <div className="space-y-2">
              {[0, 1, 2, 3, 4].map((n) => (
                <div key={n} className="grid gap-2 sm:grid-cols-4">
                  <select name="itemId" className={inputCls} aria-label="Inventory item"><option value="">{n === 0 ? "Stock item (optional)" : "—"}</option>{items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}</select>
                  <input name="name" placeholder="Or type item name" className={inputCls} />
                  <input name="qty" type="number" step="any" min="0" placeholder="Quantity" className={inputCls} />
                  <input name="unitCost" type="number" min="0" placeholder="Price each (₹)" className={inputCls} />
                </div>
              ))}
            </div>
            <p className="text-xs text-faint">Items picked from stock are added to inventory when you mark the order received.</p>
            <SubmitButton>Create purchase order</SubmitButton>
          </form>
        )}
      </Card>
    </div>
  );
}
