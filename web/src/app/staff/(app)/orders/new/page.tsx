import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can, SOURCES, PAY_MODES, parseList, parseStyles } from "@/lib/staff/shared";
import { createOrder } from "@/lib/staff/order-actions";
import { OrderForm } from "@/components/staff/OrderForm";
import { Notice } from "@/components/staff/ui";

export default async function NewOrder({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireStaff(can.orders);
  const { error } = await searchParams;
  const types = await db.productType.findMany({ where: { isActive: true }, orderBy: [{ gender: "asc" }, { name: "asc" }] });
  return (
    <div className="max-w-3xl">
      <h1 className="mb-4 text-2xl font-bold text-brand-dark">Create new order</h1>
      <Notice error={error} errors={{ phone: "Enter a valid 10-digit mobile number.", advance: "The advance can't be more than the order total.", measure: "A measurement was not a number. Use 40, 40.5 or 40 1/2." }} />
      {!types.length && (
        <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          No product types yet. You can still type each product's name, or add garment types with measurements and work steps in Settings.
        </p>
      )}
      <OrderForm
        action={createOrder}
        types={types.map((t) => ({ id: t.id, name: t.name, gender: t.gender, price: t.price, measurements: parseList(t.measurements), styles: parseStyles(t.styles), leadDays: t.leadDays }))}
        sources={SOURCES}
        modes={Object.entries(PAY_MODES)}
      />
    </div>
  );
}
