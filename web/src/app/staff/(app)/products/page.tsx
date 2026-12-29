import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can, parseList, parseStyles } from "@/lib/staff/shared";
import { loadTemplates, saveProductPrices } from "@/lib/staff/settings-actions";
import { rupees } from "@/lib/staff/format";
import { Notice, Pill } from "@/components/staff/ui";
import { SubmitButton } from "@/components/admin/ui";

const GENDERS = [["all", "All"], ["male", "Men"], ["female", "Women"], ["unisex", "Both"]] as const;

export default async function Products({ searchParams }: { searchParams: Promise<{ q?: string; g?: string; saved?: string; error?: string; edit?: string }> }) {
  await requireStaff(can.settings);
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const g = GENDERS.some(([k]) => k === sp.g) ? sp.g! : "all";
  const all = await db.productType.findMany({ orderBy: [{ gender: "asc" }, { name: "asc" }] });
  const rows = all.filter((p) => (g === "all" || p.gender === g) && (!q || p.name.toLowerCase().includes(q.toLowerCase())));
  const editing = sp.edit === "1";
  const noPrice = all.filter((p) => p.isActive && !p.price).length;
  const href = (gg: string) => `/staff/products?g=${gg}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <div className="max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-brand-dark">Products</h1>
          <p className="text-sm text-muted">Set up each product once. When you create an order, just pick it from the list and its price, measurements and style options fill in.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {all.length > 0 && !editing && <Link href="/staff/products?edit=1" className="btn-outline">Change prices</Link>}
          <Link href="/staff/products/new" className="btn-brand">+ Add product</Link>
        </div>
      </div>
      <Notice saved={sp.saved} error={sp.error} errors={{ duplicate: "A product with that name already exists." }} />

      {noPrice > 0 && !editing && (
        <Link href="/staff/products?edit=1" className="flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
          <span>{noPrice} product{noPrice === 1 ? " has" : "s have"} no price yet, so staff must type it on every order</span><span className="shrink-0 text-brand">Set prices</span>
        </Link>
      )}

      {!editing && <div className="flex flex-wrap items-center gap-2">
        <form className="flex flex-1 gap-2 sm:max-w-sm">
          <input type="hidden" name="g" value={g} />
          <input name="q" defaultValue={q} placeholder="Search products" className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm" />
          <button className="btn-outline !py-2 !text-[12px]">Search</button>
        </form>
        <div className="flex gap-1">
          {GENDERS.map(([k, label]) => (
            <Link key={k} href={href(k)} className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${g === k ? "border-brand bg-brand text-white" : "border-line bg-white text-muted"}`}>{label}</Link>
          ))}
        </div>
      </div>}

      {editing && all.length > 0 ? (
        <form action={saveProductPrices} className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-line bg-soft px-4 py-2 text-xs font-bold uppercase text-faint"><span className="flex-1">Product</span><span className="w-28">Price (₹)</span><span className="w-20">Days</span></div>
          <ul className="divide-y divide-line">
            {all.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-4 py-2">
                <span className="min-w-0 flex-1 text-sm font-semibold">{p.name}{!p.isActive && <span className="text-faint"> (hidden)</span>}</span>
                <input name={`price_${p.id}`} type="number" min={0} inputMode="numeric" defaultValue={p.price || ""} placeholder="0" aria-label={`Price of ${p.name}`} className="w-28 rounded border border-line px-2 py-1.5 text-sm" />
                <input name={`days_${p.id}`} type="number" min={0} max={365} inputMode="numeric" defaultValue={p.leadDays} aria-label={`Days for ${p.name}`} className="w-20 rounded border border-line px-2 py-1.5 text-sm" />
              </li>
            ))}
          </ul>
          <div className="sticky bottom-14 flex items-center justify-end gap-4 border-t border-line bg-white p-3 lg:bottom-0"><Link href="/staff/products" className="text-sm font-semibold text-muted">Cancel</Link><SubmitButton>Save all prices</SubmitButton></div>
        </form>
      ) : all.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center">
          <p className="font-bold">No products yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted">Start with our ready-made list of 18 common garments (suits, sherwani, kurta, shirt, blouse, lehenga …) with measurements, style options and work steps. You can change anything afterwards.</p>
          <form action={loadTemplates} className="mt-4 inline-block">
            <input type="hidden" name="back" value="products" />
            <SubmitButton className="btn-brand">Load starter products</SubmitButton>
          </form>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
          <ul className="divide-y divide-line">
            {rows.length === 0 && <li className="p-8 text-center text-sm text-faint">No products match.</li>}
            {rows.map((p) => (
              <li key={p.id}>
                <Link href={`/staff/products/${p.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-soft/60">
                  <div className="min-w-[10rem] flex-1">
                    <p className="font-bold">{p.name} {!p.isActive && <Pill tone="bg-slate-200 text-slate-700">Hidden</Pill>}</p>
                    <p className="text-xs text-faint">{parseList(p.measurements).length} measurements · {parseStyles(p.styles).length} style options · ready in {p.leadDays} days</p>
                  </div>
                  <Pill tone={p.gender === "female" ? "bg-pink-100 text-pink-700" : p.gender === "male" ? "bg-sky-100 text-sky-700" : "bg-slate-100 text-slate-700"}>{p.gender === "female" ? "Women" : p.gender === "male" ? "Men" : "Both"}</Pill>
                  <span className="w-20 text-right font-bold">{p.price ? rupees(p.price) : "—"}</span>
                  <span className="text-sm font-semibold text-brand">Edit ›</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {all.length > 0 && !editing && (
        <form action={loadTemplates} className="text-xs text-faint">
          <input type="hidden" name="back" value="products" />
          Missing a common garment? <button className="font-semibold text-brand underline">Add the ready-made ones</button> (nothing you made is changed).
        </form>
      )}
    </div>
  );
}
