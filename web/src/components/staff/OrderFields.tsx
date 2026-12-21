import { Field, inputCls } from "@/components/admin/ui";
import { isoDay } from "@/lib/staff/format";

type Values = {
  customerName?: string;
  phone?: string;
  address?: string | null;
  garments?: string;
  measurements?: string | null;
  notes?: string | null;
  total?: number;
  advance?: number;
  dueDate?: Date | null;
  assignedToId?: string | null;
};

/** The boxes shared by "New order" and "Edit order". */
export function OrderFields({ v = {}, people }: { v?: Values; people: { id: string; name: string }[] | null }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Customer name *">
        <input name="customerName" defaultValue={v.customerName} required className={inputCls} />
      </Field>
      <Field label="Phone *">
        <input name="phone" type="tel" defaultValue={v.phone} required className={inputCls} />
      </Field>
      <Field label="Address" className="sm:col-span-2">
        <input name="address" defaultValue={v.address ?? ""} className={inputCls} />
      </Field>
      <Field label="Garments *" className="sm:col-span-2" hint="One per line, e.g. 1 × 3 piece suit, navy">
        <textarea name="garments" rows={3} defaultValue={v.garments} required className={inputCls} />
      </Field>
      <Field label="Measurements" className="sm:col-span-2" hint="e.g. Chest 40, Waist 34, Sleeve 25">
        <textarea name="measurements" rows={5} defaultValue={v.measurements ?? ""} className={inputCls} />
      </Field>
      <Field label="Notes (fabric, style)" className="sm:col-span-2">
        <textarea name="notes" rows={2} defaultValue={v.notes ?? ""} className={inputCls} />
      </Field>
      <Field label="Total price (₹)">
        <input name="total" type="number" min={0} inputMode="numeric" defaultValue={v.total || ""} className={inputCls} />
      </Field>
      <Field label="Advance / paid (₹)">
        <input name="advance" type="number" min={0} inputMode="numeric" defaultValue={v.advance || ""} className={inputCls} />
      </Field>
      <Field label="Delivery date">
        <input name="dueDate" type="date" defaultValue={isoDay(v.dueDate ?? null)} className={inputCls} />
      </Field>
      {people && (
        <Field label="Assigned to">
          <select name="assignedToId" defaultValue={v.assignedToId ?? ""} className={inputCls}>
            <option value="">Not assigned</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </Field>
      )}
    </div>
  );
}
