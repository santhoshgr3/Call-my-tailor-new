import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { createOrder } from "@/lib/staff/actions";
import { can } from "@/lib/staff/shared";
import { Card, SubmitButton } from "@/components/admin/ui";
import { OrderFields } from "@/components/staff/OrderFields";

export default async function NewOrder({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const me = await requireStaff(can.createOrder);
  const { error } = await searchParams;
  const people = can.assign(me.role)
    ? await db.staff.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } })
    : null;
  return (
    <Card>
      <h1 className="mb-4 text-lg font-bold text-brand-dark">New order</h1>
      {error && <p className="mb-3 text-sm font-semibold text-brand">Name, phone and garments are needed.</p>}
      <form action={createOrder} className="space-y-4">
        <OrderFields people={people} />
        <SubmitButton>Save order</SubmitButton>
      </form>
    </Card>
  );
}
