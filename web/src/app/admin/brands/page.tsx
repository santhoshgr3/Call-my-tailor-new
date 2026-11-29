import { db } from "@/lib/db";
import { PageHeader, Card, inputCls, SubmitButton } from "@/components/admin/ui";
import { ImageField } from "@/components/admin/ImageField";
import { saveBrand, deleteBrand } from "../homepage/actions";

export const dynamic = "force-dynamic";

export default async function BrandsPage() {
  const [brands, specs] = await Promise.all([
    db.fabricBrand.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.productSpec.findMany({
      where: { key: { in: ["fabric brand", "brand"], mode: "insensitive" } },
      select: { value: true },
    }),
  ]);
  // how many products use each brand
  const counts = new Map<string, number>();
  for (const s of specs) {
    const k = s.value.trim().toLowerCase();
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Brands"
        subtitle="Cloth brands for products. Pick one on each product (Products → edit → Brand). Brands with a logo and Active also show in the homepage Fabric Brands strip."
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <form action={saveBrand} className="space-y-2">
            <p className="text-sm font-bold">Add brand</p>
            <input name="name" required className={inputCls} placeholder="Brand name (e.g. Raymond)" />
            <ImageField name="logoUrl" placeholder="Logo URL or upload (optional)" />
            <input name="sortOrder" type="number" defaultValue={brands.length} className={inputCls + " w-20"} title="Sort order" />
            <input type="hidden" name="isActive" value="on" />
            <SubmitButton>Add brand</SubmitButton>
          </form>
        </Card>
        {brands.map((br) => {
          const used = counts.get(br.name.trim().toLowerCase()) ?? 0;
          return (
            <Card key={br.id}>
              <form action={saveBrand} className="space-y-2">
                <input type="hidden" name="id" value={br.id} />
                <div className="flex items-center justify-between gap-2">
                  <input name="name" required defaultValue={br.name} className={inputCls} placeholder="Name" />
                  <span className="shrink-0 rounded-full bg-soft px-2 py-0.5 text-[11px] text-muted">
                    {used} product{used === 1 ? "" : "s"}
                  </span>
                </div>
                <ImageField name="logoUrl" defaultValue={br.logoUrl} placeholder="Logo URL or upload (optional)" />
                <div className="flex flex-wrap items-center gap-2">
                  <input name="sortOrder" type="number" defaultValue={br.sortOrder} className={inputCls + " w-20"} title="Sort order" />
                  <label className="flex items-center gap-1 text-sm">
                    <input type="checkbox" name="isActive" defaultChecked={br.isActive} /> Active
                  </label>
                  <SubmitButton className="btn-outline !py-1.5 !text-[11px]">Save</SubmitButton>
                </div>
              </form>
              <form action={deleteBrand} className="mt-1 text-right">
                <input type="hidden" name="id" value={br.id} />
                <button className="text-xs text-faint hover:text-brand">Delete</button>
              </form>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
