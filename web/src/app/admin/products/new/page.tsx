import { PageHeader } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/ProductForm";
import { getCategoriesForForm, EMPTY_PRODUCT } from "@/lib/admin-helpers";
import { db } from "@/lib/db";

export default async function NewProductPage() {
  const [categories, brandLogos] = await Promise.all([
    getCategoriesForForm(),
    db.fabricBrand.findMany({ where: { isActive: true }, select: { name: true, logoUrl: true } }).catch(() => []),
  ]);
  return (
    <div>
      <PageHeader title="New product" subtitle="Add a product to your catalog" />
      <ProductForm initial={EMPTY_PRODUCT} categories={categories} brandLogos={brandLogos} mode="create" />
    </div>
  );
}
