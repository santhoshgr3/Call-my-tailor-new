import Link from "next/link";
import { changeVisit, finishVisit } from "@/lib/staff/visit-actions";
import { deleteAppointment } from "@/lib/staff/misc-actions";
import { normPhone } from "@/lib/staff/shared";
import { hoursAgo } from "@/lib/staff/format";
import { Field, inputCls, SubmitButton } from "@/components/admin/ui";
import { Pill } from "./ui";

export type Person = { id: string; name: string; phone: string | null };
export type Visit = {
  id: string; clientName: string; phone: string | null; at: Date; note: string | null; address: string | null; bookingId: string | null;
  assignedToId: string | null; status: string; outcome: string | null; orderId: string | null; assignedTo: { name: string; phone: string | null } | null;
};

const ist = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", ...o }).format(d);
export const dayOf = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);
const timeOf = (d: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" }).format(d);
export const mapLink = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

export function PersonSelect({ people, value }: { people: Person[]; value?: string | null }) {
  return (
    <select name="staffId" defaultValue={value ?? ""} className={inputCls}>
      <option value="">Nobody yet</option>
      {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
    </select>
  );
}

/** One visit, with big buttons for the person standing in the street with a phone. */
export function VisitCard({ v, office, people = [], items, orderLink, showDay = true }: { v: Visit; office: boolean; people?: Person[]; items?: string; orderLink?: string | null; showDay?: boolean }) {
  const phone = normPhone(v.phone ?? "");
  const planned = v.status === "planned";
  const late = planned && hoursAgo(v.at) > 1;
  const big = "flex min-h-11 items-center justify-center rounded-lg border border-line bg-white px-3 text-sm font-semibold text-ink hover:border-brand";
  const tell = normPhone(v.assignedTo?.phone ?? "");
  const brief = `Visit: ${v.clientName}\n${ist(v.at, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}\n${phone}\n${v.address ?? ""}${v.address ? `\n${mapLink(v.address)}` : ""}${items ? `\n${items}` : ""}${v.note ? `\n${v.note}` : ""}`;
  return (
    <li className="rounded-xl border border-line bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-brand">{ist(v.at, { hour: "numeric", minute: "2-digit" })}{showDay && ` · ${ist(v.at, { weekday: "short", day: "numeric", month: "short" })}`}</p>
          <h3 className="text-lg font-bold leading-tight">{v.clientName}</h3>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          {v.status === "done" ? <Pill tone="bg-green-100 text-green-700">Visited</Pill> : v.status === "missed" ? <Pill tone="bg-red-100 text-red-700">Not met</Pill> : late ? <Pill tone="bg-orange-100 text-orange-700">Late</Pill> : null}
          {office && <Pill tone={v.assignedTo ? undefined : "bg-red-100 text-red-700"}>{v.assignedTo?.name ?? "Nobody assigned"}</Pill>}
        </div>
      </div>
      {v.address && <p className="mt-1 text-sm text-muted">{v.address}</p>}
      {items && <p className="mt-1 text-sm">Wants: <b>{items}</b></p>}
      {v.note && <p className="mt-1 whitespace-pre-line text-sm text-muted">{v.note}</p>}
      {v.outcome && <p className="mt-1 text-sm"><b>Result:</b> {v.outcome}</p>}

      <div className="mt-3 grid grid-cols-3 gap-2">
        {phone && <a href={`tel:${phone}`} className={big}>Call</a>}
        {phone && <a href={`https://wa.me/91${phone}?text=${encodeURIComponent(`Hello ${v.clientName}, this is Call My Tailor. I am on my way for your home visit.`)}`} target="_blank" rel="noreferrer" className={big}>WhatsApp</a>}
        {v.address && <a href={mapLink(v.address)} target="_blank" rel="noreferrer" className={big}>Map</a>}
      </div>
      {orderLink ? <Link href={orderLink} className="btn-outline mt-2 w-full">Open the order</Link>
        : planned && <Link href={`/staff/orders/new?visit=${v.id}`} className="btn-brand mt-2 w-full">Take order</Link>}

      {planned && (
        <details className="mt-3">
          <summary className="cursor-pointer py-1 text-sm font-semibold text-muted">No order taken?</summary>
          <form action={finishVisit} className="mt-2 space-y-2">
            <input type="hidden" name="id" value={v.id} />
            <input name="outcome" placeholder="What happened? e.g. wants to think, not at home" className={inputCls} />
            <div className="grid grid-cols-2 gap-2">
              <button name="act" value="done" className="btn-outline !px-2">Visited, no order</button>
              <button name="act" value="missed" className="btn-outline !px-2">Could not meet</button>
            </div>
          </form>
        </details>
      )}
      {office && v.status !== "done" && (
        <details className="mt-1">
          <summary className="cursor-pointer py-1 text-sm font-semibold text-brand">{v.assignedTo ? "Change person or time" : "Assign someone"}</summary>
          <form action={changeVisit} className="mt-2 grid grid-cols-2 gap-2">
            <input type="hidden" name="id" value={v.id} />
            <Field label="Date"><input name="date" type="date" required defaultValue={dayOf(v.at)} className={inputCls} /></Field>
            <Field label="Time"><input name="time" type="time" required defaultValue={timeOf(v.at)} className={inputCls} /></Field>
            <Field label="Who goes" className="col-span-2"><PersonSelect people={people} value={v.assignedToId} /></Field>
            <SubmitButton>Save</SubmitButton>
          </form>
          <form action={deleteAppointment} className="mt-2"><input type="hidden" name="id" value={v.id} /><input type="hidden" name="back" value="visits" /><button className="text-xs font-semibold text-red-600">Remove this visit</button></form>
        </details>
      )}
      {office && planned && tell && (
        <a href={`https://wa.me/91${tell}?text=${encodeURIComponent(brief)}`} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-semibold text-green-700">Send details to {v.assignedTo!.name} on WhatsApp</a>
      )}
    </li>
  );
}
