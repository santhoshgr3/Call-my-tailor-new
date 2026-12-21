import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { changeStage, updateOrder } from "@/lib/staff/actions";
import { can, STAGES, type Stage } from "@/lib/staff/shared";
import { rupees, showDay, showTime } from "@/lib/staff/format";
import { Card, Field, inputCls, SubmitButton } from "@/components/admin/ui";
import { OrderFields } from "@/components/staff/OrderFields";

export default async function Job({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const me = await requireStaff();
  const { id } = await params;
  const { saved } = await searchParams;
  const j = await db.workOrder.findFirst({
    where: { id, ...(can.seeAllOrders(me.role) ? {} : { assignedToId: me.id }) },
    include: { assignedTo: { select: { name: true } }, logs: { orderBy: { createdAt: "desc" } } },
  });
  if (!j) notFound();
  const people = can.assign(me.role)
    ? await db.staff.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } })
    : null;
  const contact = can.seeContact(me.role);
  const money = can.seeMoney(me.role);
  const stages = Object.entries(STAGES).filter(([k]) => k !== "cancelled" || can.cancel(me.role) || j.stage === "cancelled");
  const row = (label: string, value: React.ReactNode) => (
    <div>
      <dt className="text-xs font-bold uppercase text-faint">{label}</dt>
      <dd className="whitespace-pre-line text-sm text-ink">{value || "—"}</dd>
    </div>
  );

  return (
    <div className="space-y-4">
      {saved && <p className="text-sm font-semibold text-green-700">Saved.</p>}
      <Card>
        <h1 className="mb-3 text-lg font-bold text-brand-dark">
          Job #{j.number} · {j.customerName}
        </h1>
        <dl className="grid gap-3 sm:grid-cols-2">
          {row("Status", STAGES[j.stage as Stage] ?? j.stage)}
          {row("Delivery", showDay(j.dueDate))}
          {contact && row("Phone", <a href={`tel:${j.phone}`} className="text-brand underline">{j.phone}</a>)}
          {row("Assigned to", j.assignedTo?.name)}
          {contact && row("Address", j.address)}
          {row("Garments", j.garments)}
          {row("Measurements", j.measurements)}
          {row("Notes", j.notes)}
          {money && row("Payment", `Total ${rupees(j.total)} · Paid ${rupees(j.advance)} · Balance ${rupees(Math.max(0, j.total - j.advance))}`)}
        </dl>
      </Card>

      <Card>
        <form action={changeStage} className="space-y-3">
          <input type="hidden" name="id" value={j.id} />
          <Field label="Update status">
            <select name="stage" defaultValue={j.stage} key={j.stage} className={inputCls}>
              {stages.map(([k, label]) => (
                <option key={k} value={k}>{label}</option>
              ))}
            </select>
          </Field>
          <Field label="Note (optional)">
            <input name="note" className={inputCls} />
          </Field>
          <SubmitButton>Update</SubmitButton>
        </form>
      </Card>

      {can.editOrder(me.role) && (
        <Card>
          <details>
            <summary className="cursor-pointer font-bold">Edit order details</summary>
            <form action={updateOrder} className="mt-4 space-y-4" key={j.updatedAt.toISOString()}>
              <input type="hidden" name="id" value={j.id} />
              <OrderFields v={j} people={people} />
              <SubmitButton>Save changes</SubmitButton>
            </form>
          </details>
        </Card>
      )}

      <Card>
        <h2 className="mb-2 font-bold">History</h2>
        <ul className="space-y-2 text-sm">
          {j.logs
            // payment lines are hidden from people who can't see money
            .filter((l) => money || !l.action.startsWith("Payment"))
            .map((l) => (
              <li key={l.id}>
                <span className="text-ink">{l.action}</span>
                {l.note && <span className="text-muted"> — {l.note}</span>}
                <span className="block text-xs text-faint">{l.staffName} · {showTime(l.createdAt)}</span>
              </li>
            ))}
        </ul>
      </Card>
    </div>
  );
}
