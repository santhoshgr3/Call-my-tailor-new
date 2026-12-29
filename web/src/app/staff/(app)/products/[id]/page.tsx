import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can, parseList, parseSteps, parseStyles } from "@/lib/staff/shared";
import { getShop } from "@/lib/staff/data";
import { copyProduct, deleteProductType, saveProductType } from "@/lib/staff/settings-actions";
import { ProductEditor } from "@/components/staff/ProductEditor";
import { Notice } from "@/components/staff/ui";
import { ConfirmButton } from "@/components/staff/ConfirmButton";
import { SubmitButton } from "@/components/admin/ui";

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string; duplicate?: string }> }) {
  await requireStaff(can.settings);
  const { id } = await params;
  const sp = await searchParams;
  const [p, shop] = await Promise.all([db.productType.findUnique({ where: { id }, include: { _count: { select: { lines: true } } } }), getShop()]);
  if (!p) notFound();
  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <Link href="/staff/products" className="text-sm font-semibold text-brand">‹ All products</Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-brand-dark">{p.name}</h1>
          <form action={copyProduct}><input type="hidden" name="id" value={p.id} /><SubmitButton className="btn-outline !py-1.5 !text-[11px]">Make a copy</SubmitButton></form>
        </div>
      </div>
      <Notice saved={sp.saved} error={sp.error ?? (sp.duplicate ? "duplicate" : undefined)} errors={{ duplicate: "A product with that name already exists." }} />
      <ProductEditor
        key={p.id}
        action={saveProductType}
        allTasks={shop.tasks}
        init={{ id: p.id, name: p.name, gender: p.gender, price: p.price, leadDays: p.leadDays, isActive: p.isActive, measurements: parseList(p.measurements), styles: parseStyles(p.styles), steps: parseSteps(p.tasks) }}
      />
      <form action={deleteProductType} className="rounded-2xl border border-red-200 bg-red-50/50 p-4">
        <input type="hidden" name="id" value={p.id} />
        <p className="text-sm font-bold text-red-700">Delete this product</p>
        <p className="mb-2 text-xs text-muted">{p._count.lines ? `${p._count.lines} earlier order item(s) use it. They keep their details; only the shortcut is removed. Hiding it from the order form is safer.` : "Not used on any order yet."}</p>
        <ConfirmButton ask={`Delete ${p.name}? This cannot be undone.`} className="rounded border border-red-300 bg-white px-3 py-1.5 text-xs font-bold text-red-600">Delete product</ConfirmButton>
      </form>
    </div>
  );
}
