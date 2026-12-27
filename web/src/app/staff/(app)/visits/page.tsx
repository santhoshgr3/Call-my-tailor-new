import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { orderHref, orderScope, VISIT_ROLES } from "@/lib/staff/access";
import { can } from "@/lib/staff/shared";
import { bookingItems, bookingsWaiting } from "@/lib/staff/visits";
import { assignBooking } from "@/lib/staff/visit-actions";
import { addAppointment } from "@/lib/staff/misc-actions";
import { showTime, todayIST } from "@/lib/staff/format";
import { Card, Field, inputCls, SubmitButton } from "@/components/admin/ui";
import { Notice, Tabs } from "@/components/staff/ui";
import { dayOf, PersonSelect, VisitCard, type Visit } from "@/components/staff/VisitCard";

/** Bookings store the time as typed on the website, e.g. "10:00 AM - 12:00 PM" or "14:30". */
function startTime(s: string | null) {
  const m = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i.exec(s ?? "");
  if (!m) return "10:00";
  let h = Number(m[1]);
  if (/pm/i.test(m[3] ?? "") && h < 12) h += 12;
  if (/am/i.test(m[3] ?? "") && h === 12) h = 0;
  return h < 24 ? `${String(h).padStart(2, "0")}:${m[2] ?? "00"}` : "10:00";
}

export default async function Visits({ searchParams }: { searchParams: Promise<{ v?: string; error?: string; saved?: string }> }) {
  const me = await requireStaff(can.visits);
  const sp = await searchParams;
  const office = can.orders(me.role);
  const past = sp.v === "past";
  const today = todayIST();
  const mine: Prisma.AppointmentWhereInput = office ? {} : { assignedToId: me.id };
  const [rows, waiting, people] = await Promise.all([
    db.appointment.findMany({
      // an appointment somebody still has to go to stays on the first tab, however old it is
      where: past ? { ...mine, status: { not: "planned" } } : { ...mine, OR: [{ status: "planned" }, { at: { gte: new Date(`${today}T00:00:00+05:30`) } }] },
      orderBy: { at: past ? "desc" : "asc" }, take: 150, include: { assignedTo: { select: { name: true, phone: true } } },
    }),
    office && !past ? bookingsWaiting() : [],
    office ? db.staff.findMany({ where: { isActive: true, role: { in: VISIT_ROLES } }, select: { id: true, name: true, phone: true }, orderBy: { name: "asc" } }) : [],
  ]);
  const orderIds = rows.map((r) => r.orderId).filter(Boolean) as string[];
  const [items, openable] = await Promise.all([
    bookingItems(rows.map((r) => r.bookingId)),
    orderIds.length ? db.staffOrder.findMany({ where: { AND: [{ id: { in: orderIds } }, orderScope(me)] }, select: { id: true } }) : [],
  ]);
  const ok = new Set(openable.map((o) => o.id));
  const card = (v: Visit, showDay: boolean) => <VisitCard key={v.id} v={v} office={office} people={people} showDay={showDay} items={items.get(v.bookingId ?? "")} orderLink={v.orderId && ok.has(v.orderId) ? orderHref(me.role, v.orderId) : null} />;
  const groups: [string, Visit[]][] = past ? [["", rows]] : [
    ["From earlier days, not finished", rows.filter((v) => dayOf(v.at) < today)],
    ["Today", rows.filter((v) => dayOf(v.at) === today)],
    ["Coming up", rows.filter((v) => dayOf(v.at) > today)],
  ];

  return (
    <div className="max-w-3xl space-y-5">
      <h1 className="text-2xl font-bold text-brand-dark">{office ? "Home visits" : "My visits"}</h1>
      <Notice error={sp.error} saved={sp.saved} errors={{ "1": "Enter the name, date and time." }} />
      <Tabs tabs={[["", "Upcoming"], ["past", "Finished"]]} active={past ? "past" : ""} hrefFor={(k) => `/staff/visits${k ? `?v=${k}` : ""}`} />

      {waiting.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-bold">Website bookings waiting for someone ({waiting.length})</h2>
          {waiting.map((b) => (
            <Card key={b.id} className="!border-amber-300 !bg-amber-50 !p-4">
              <p className="font-bold">{b.name} · <a href={`tel:${b.phone}`} className="text-brand">{b.phone}</a></p>
              <p className="text-sm text-muted">{[b.address, b.city, b.pincode].filter(Boolean).join(", ")}</p>
              {b.items.length > 0 && <p className="text-sm">Wants: <b>{b.items.map((i) => `${i.qty} × ${i.title}`).join(", ")}</b></p>}
              <p className="text-xs text-faint">Asked for: {[b.preferredDate, b.preferredTime].filter(Boolean).join(" ") || "no time given"} · booked {showTime(b.createdAt)}</p>
              <form action={assignBooking} className="mt-3 grid grid-cols-2 items-end gap-2 sm:grid-cols-4">
                <input type="hidden" name="bookingId" value={b.id} />
                <Field label="Date"><input name="date" type="date" required defaultValue={/^\d{4}-\d{2}-\d{2}$/.test(b.preferredDate ?? "") ? b.preferredDate! : today} className={inputCls} /></Field>
                <Field label="Time"><input name="time" type="time" required defaultValue={startTime(b.preferredTime)} className={inputCls} /></Field>
                <Field label="Who goes"><PersonSelect people={people} /></Field>
                <SubmitButton>Assign</SubmitButton>
              </form>
            </Card>
          ))}
        </section>
      )}

      {office && !past && (
        <details className="rounded-lg border border-line bg-white p-4">
          <summary className="cursor-pointer font-bold text-brand">+ Add a visit</summary>
          <form action={addAppointment} className="mt-3 grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="back" value="visits" />
            <Field label="Customer name *"><input name="clientName" required className={inputCls} /></Field>
            <Field label="Mobile"><input name="phone" type="tel" inputMode="numeric" className={inputCls} /></Field>
            <Field label="Address" className="sm:col-span-2"><input name="address" className={inputCls} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date *"><input name="date" type="date" required defaultValue={today} className={inputCls} /></Field>
              <Field label="Time *"><input name="time" type="time" required defaultValue="10:00" className={inputCls} /></Field>
            </div>
            <Field label="Who goes"><PersonSelect people={people} /></Field>
            <Field label="Note" className="sm:col-span-2"><input name="note" placeholder="e.g. 2 blouses, bring silk samples" className={inputCls} /></Field>
            <div><SubmitButton>Add visit</SubmitButton></div>
          </form>
        </details>
      )}

      {!rows.length && <p className="py-8 text-center text-sm text-faint">{past ? "No finished visits yet." : office ? "No visits planned." : "No visits given to you yet."}</p>}
      {groups.map(([title, list]) => list.length > 0 && (
        <section key={title} className="space-y-2">
          {title && <h2 className="font-bold">{title} ({list.length})</h2>}
          <ul className="space-y-3">{list.map((v) => card(v, title !== "Today"))}</ul>
        </section>
      ))}
    </div>
  );
}
