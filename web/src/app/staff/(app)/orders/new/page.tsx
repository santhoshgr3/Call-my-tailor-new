import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can, SOURCES, PAY_MODES, normPhone, parseList, parseMap, parseStyles } from "@/lib/staff/shared";
import { createOrder } from "@/lib/staff/order-actions";
import { OrderForm, type Prefill } from "@/components/staff/OrderForm";
import { Notice } from "@/components/staff/ui";

/** Starting from a home visit: the customer and what they asked for are already filled in. */
async function fromVisit(me: { id: string; role: string }, id: string): Promise<Prefill | undefined> {
  const v = await db.appointment.findFirst({ where: { id, ...(can.orders(me.role) ? {} : { assignedToId: me.id }) } });
  if (!v || v.orderId) return undefined;
  const phone = normPhone(v.phone ?? "");
  const [items, c] = await Promise.all([
    v.bookingId ? db.bookingItem.findMany({ where: { bookingId: v.bookingId }, select: { title: true, qty: true, price: true } }) : [],
    phone ? db.client.findUnique({ where: { phone }, select: { name: true, address: true, profile: true, _count: { select: { orders: true } } } }) : null,
  ]);
  const { _on, ...profile } = parseMap(c?.profile);
  return {
    visitId: v.id, name: c?.name ?? v.clientName, phone, address: v.address ?? c?.address ?? "", notes: v.note ?? "", items,
    saved: c ? { profile, on: _on ?? null, orders: c._count.orders } : null,
  };
}

/** Starting from the Clients page: the customer and their saved measurements are already filled in. */
async function fromClient(id: string): Promise<Prefill | undefined> {
  const c = await db.client.findUnique({ where: { id }, include: { _count: { select: { orders: true } } } });
  if (!c) return undefined;
  const { _on, ...profile } = parseMap(c.profile);
  return { name: c.name, phone: c.phone, address: c.address ?? "", notes: "", items: [], saved: { profile, on: _on ?? null, orders: c._count.orders } };
}

export default async function NewOrder({ searchParams }: { searchParams: Promise<{ error?: string; visit?: string; client?: string }> }) {
  const me = await requireStaff(can.takeOrders);
  const { error, visit, client } = await searchParams;
  const [types, prefill] = await Promise.all([
    db.productType.findMany({ where: { isActive: true }, orderBy: [{ gender: "asc" }, { name: "asc" }] }),
    visit ? fromVisit(me, visit) : client && can.clients(me.role) ? fromClient(client) : undefined,
  ]);
  return (
    <div className="max-w-3xl">
      <h1 className="mb-4 text-2xl font-bold text-brand-dark">{prefill ? `Order for ${prefill.name}` : "Create new order"}</h1>
      <Notice error={error} errors={{ phone: "Enter a valid 10-digit mobile number.", advance: "The advance can't be more than the order total.", measure: "A measurement was not a number. Use 40, 40.5 or 40 1/2." }} />
      {!types.length && (
        <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          No products yet. You can still choose “Other” and type each product&apos;s name{can.settings(me.role) ? ", or add products with prices and measurements under Products" : ""}.
        </p>
      )}
      <OrderForm
        key={prefill?.visitId ?? prefill?.phone ?? "new"}
        staffId={me.id}
        prefill={prefill}
        action={createOrder}
        types={types.map((t) => ({ id: t.id, name: t.name, gender: t.gender, price: t.price, measurements: parseList(t.measurements), styles: parseStyles(t.styles), leadDays: t.leadDays }))}
        sources={SOURCES}
        modes={Object.entries(PAY_MODES)}
      />
    </div>
  );
}
