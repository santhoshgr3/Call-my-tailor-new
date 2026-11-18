import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/ProductForm";
import { getCategoriesForForm, getProductForForm } from "@/lib/admin-helpers";
import { db } from "@/lib/db";

export default async function EditProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const { id } = await params;
  const { created } = await searchParams;
  const [initial, categories, brandLogos] = await Promise.all([
    getProductForForm(id),
    getCategoriesForForm(),
    db.fabricBrand.findMany({ where: { isActive: true }, select: { name: true, logoUrl: true } }).catch(() => []),
  ]);
  if (!initial) notFound();

  return (
    <div>
      <PageHeader title="Edit product" subtitle={initial.name} />
      <ProductForm
        initial={initial}
        categories={categories}
        brandLogos={brandLogos}
        mode="edit"
        justCreated={created === "1"}
      />
    </div>
  );
}
