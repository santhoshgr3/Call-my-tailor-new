import Link from "next/link";
import { requireStaff } from "@/lib/staff/auth";
import { can } from "@/lib/staff/shared";
import { getShop } from "@/lib/staff/data";
import { saveProductType } from "@/lib/staff/settings-actions";
import { ProductEditor } from "@/components/staff/ProductEditor";
import { Notice } from "@/components/staff/ui";

export default async function NewProduct({ searchParams }: { searchParams: Promise<{ duplicate?: string }> }) {
  await requireStaff(can.settings);
  const sp = await searchParams;
  const shop = await getShop();
  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <Link href="/staff/products" className="text-sm font-semibold text-brand">‹ All products</Link>
        <h1 className="text-2xl font-bold text-brand-dark">Add product</h1>
      </div>
      <Notice error={sp.duplicate ? "duplicate" : undefined} errors={{ duplicate: "A product with that name already exists." }} />
      <ProductEditor
        action={saveProductType}
        allTasks={shop.tasks}
        init={{ name: "", gender: "male", price: 0, leadDays: 7, isActive: true, measurements: [], styles: [], steps: shop.tasks.filter((t) => ["Marking", "Cutting", "Stitching", "Finishing", "Packing"].includes(t)).map((name) => ({ name, rate: 0 })) }}
      />
    </div>
  );
}
