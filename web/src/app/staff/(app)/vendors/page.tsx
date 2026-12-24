import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can } from "@/lib/staff/shared";
import { saveVendor } from "@/lib/staff/ops-actions";
import { Card, Field, inputCls, SubmitButton } from "@/components/admin/ui";
import { Notice } from "@/components/staff/ui";

export default async function Vendors({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  await requireStaff(can.purchases);
  const sp = await searchParams;
  const vendors = await db.vendor.findMany({ orderBy: [{ isActive: "desc" }, { name: "asc" }], include: { _count: { select: { orders: true, tasks: true } } } });
  const form = (v?: (typeof vendors)[number]) => (
    <form action={saveVendor} className="grid gap-3 sm:grid-cols-3">
      {v && <input type="hidden" name="id" value={v.id} />}
      <Field label="Name *"><input name="name" defaultValue={v?.name} required className={inputCls} /></Field>
      <Field label="Phone"><input name="phone" defaultValue={v?.phone ?? ""} className={inputCls} /></Field>
      <Field label="GST"><input name="gst" defaultValue={v?.gst ?? ""} className={inputCls} /></Field>
      <Field label="Address" className="sm:col-span-2"><input name="address" defaultValue={v?.address ?? ""} className={inputCls} /></Field>
      <Field label="Notes"><input name="notes" defaultValue={v?.notes ?? ""} className={inputCls} /></Field>
      {v && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={v.isActive} className="h-4 w-4" /> Active</label>}
      <div><SubmitButton className={v ? "btn-outline !py-1.5 !text-[11px]" : undefined}>{v ? "Save" : "Add vendor"}</SubmitButton></div>
    </form>
  );
  return (
    <div className="max-w-4xl space-y-4">
      <h1 className="text-2xl font-bold text-brand-dark">Vendors</h1>
      <p className="text-sm text-muted">Suppliers of fabric and material, and outside workshops you outsource steps to.</p>
      <Notice error={sp.error} saved={sp.saved} />
      <Card><h2 className="mb-3 font-bold">Add vendor</h2>{form()}</Card>
      {vendors.map((v) => (
        <details key={v.id} className={`rounded-xl border border-line bg-white p-4 ${v.isActive ? "" : "opacity-60"}`}>
          <summary className="cursor-pointer font-semibold">{v.name} <span className="font-normal text-faint">· {v.phone ?? "no phone"} · {v._count.orders} purchases · {v._count.tasks} outsourced steps</span></summary>
          <div className="mt-3">{form(v)}</div>
        </details>
      ))}
    </div>
  );
}
