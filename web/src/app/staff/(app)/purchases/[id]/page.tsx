import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can, PAY_MODES } from "@/lib/staff/shared";
import { cancelPurchase, payPurchase, receivePurchase } from "@/lib/staff/ops-actions";
import { rupees, showDay, showTime } from "@/lib/staff/format";
import { ConfirmButton } from "@/components/staff/ConfirmButton";
import { Card, Field, inputCls, SubmitButton } from "@/components/admin/ui";
import { Notice, Pill } from "@/components/staff/ui";
import { PrintButton } from "@/components/staff/PrintButton";

export default async function PurchasePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string }> }) {
  await requireStaff(can.purchases);
  const { id } = await params;
  const sp = await searchParams;
  const po = await db.purchaseOrder.findUnique({ where: { id }, include: { vendor: true, items: true, payments: { orderBy: { createdAt: "desc" } } } });
  if (!po) notFound();
  const total = po.items.reduce((s, i) => s + Math.round(i.qty * i.unitCost), 0);
  const paid = po.payments.reduce((s, p) => s + p.amount, 0);
  const due = total - paid;
  return (
    <div className="max-w-3xl space-y-4">
      <Notice error={sp.error} saved={sp.saved} errors={{ amount: "The payment can't be more than what is still due." }} />
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold text-brand-dark">Purchase order #{po.number}</h1>
            <p className="text-sm"><b>{po.vendor.name}</b>{po.vendor.phone ? ` · ${po.vendor.phone}` : ""}</p>
            <p className="text-xs text-faint">Created {showTime(po.createdAt)} by {po.createdBy}{po.expected ? ` · expected ${showDay(po.expected)}` : ""}</p>
            {po.notes && <p className="mt-1 text-sm text-muted">{po.notes}</p>}
          </div>
          <div className="flex items-center gap-2"><Pill tone={po.status === "received" ? "bg-green-100 text-green-700" : po.status === "cancelled" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"}>{po.status}</Pill><PrintButton label="Print" /></div>
        </div>
        <table className="mt-4 w-full text-sm">
          <thead><tr className="border-b border-line text-left text-xs uppercase text-faint"><th className="py-2">Item</th><th>Qty</th><th>Price</th><th className="text-right">Amount</th></tr></thead>
          <tbody>{po.items.map((i) => <tr key={i.id} className="border-b border-line"><td className="py-2">{i.name}</td><td>{+i.qty.toFixed(2)}</td><td>{rupees(i.unitCost)}</td><td className="text-right">{rupees(Math.round(i.qty * i.unitCost))}</td></tr>)}</tbody>
        </table>
        <p className="mt-3 text-right text-sm">Total <b>{rupees(total)}</b> · Paid <b className="text-green-700">{rupees(paid)}</b> · Due <b className={due ? "text-brand" : ""}>{rupees(due)}</b></p>
        {po.status === "ordered" && (
          <div className="mt-3 flex gap-2 print:hidden">
            <form action={receivePurchase}><input type="hidden" name="id" value={po.id} /><SubmitButton className="btn-brand !py-1.5 !text-[11px]">Mark received (adds to stock)</SubmitButton></form>
            <form action={cancelPurchase}><input type="hidden" name="id" value={po.id} /><ConfirmButton ask="Cancel this purchase order? This cannot be undone." className="btn-outline !py-1.5 !text-[11px]">Cancel order</ConfirmButton></form>
          </div>
        )}
      </Card>
      {po.status !== "cancelled" && (
        <Card>
          <h2 className="mb-2 font-bold">Payments to vendor</h2>
          <ul className="text-sm text-muted">{po.payments.map((p) => <li key={p.id}>{rupees(p.amount)} · {PAY_MODES[p.mode as keyof typeof PAY_MODES] ?? p.mode} · {showTime(p.createdAt)} · {p.createdBy}</li>)}{!po.payments.length && <li className="text-faint">None yet.</li>}</ul>
          {due > 0 && (
            <form action={payPurchase} className="mt-3 grid gap-3 sm:grid-cols-3 print:hidden">
              <input type="hidden" name="id" value={po.id} />
              <Field label="Amount (₹)"><input name="amount" type="number" min={1} max={due} defaultValue={due} required className={inputCls} /></Field>
              <Field label="Paid by"><select name="mode" className={inputCls}>{Object.entries(PAY_MODES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
              <div className="flex items-end"><SubmitButton>Record payment</SubmitButton></div>
            </form>
          )}
        </Card>
      )}
      <Link href="/staff/purchases" className="text-sm font-semibold text-brand print:hidden">← All purchases</Link>
    </div>
  );
}
