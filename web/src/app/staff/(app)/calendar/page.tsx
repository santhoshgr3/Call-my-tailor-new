import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can, ACTIVE_LINE } from "@/lib/staff/shared";
import { addAppointment, deleteAppointment } from "@/lib/staff/misc-actions";
import { todayIST } from "@/lib/staff/format";
import { ConfirmButton } from "@/components/staff/ConfirmButton";
import { Card, Field, inputCls, SubmitButton } from "@/components/admin/ui";

export default async function Calendar({ searchParams }: { searchParams: Promise<{ m?: string; error?: string }> }) {
  await requireStaff(can.orders);
  const sp = await searchParams;
  const m = /^\d{4}-\d{2}$/.test(sp.m ?? "") ? sp.m! : todayIST().slice(0, 7);
  const [y, mo] = m.split("-").map(Number);
  const first = new Date(Date.UTC(y, mo - 1, 1));
  const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const lead = first.getUTCDay();
  const shift = (n: number) => { const d = new Date(Date.UTC(y, mo - 1 + n, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
  const [trials, lines, appts] = await Promise.all([
    db.orderLine.findMany({ where: { status: { in: ACTIVE_LINE }, trialDate: { gte: first, lt: new Date(Date.UTC(y, mo, 1)) } }, include: { order: { include: { client: true } } } }),
    db.orderLine.findMany({ where: { status: { in: ACTIVE_LINE }, deliveryDate: { gte: first, lt: new Date(Date.UTC(y, mo, 1)) } }, include: { order: { include: { client: true } } }, orderBy: { createdAt: "asc" } }),
    db.appointment.findMany({ where: { at: { gte: new Date(`${m}-01T00:00:00+05:30`), lt: new Date(`${shift(1)}-01T00:00:00+05:30`) } }, orderBy: { at: "asc" } }),
  ]);
  const byDay = (n: number) => `${m}-${String(n).padStart(2, "0")}`;
  const tz = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);
  const today = todayIST();
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-brand-dark">{first.toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })}</h1>
        <div className="flex gap-2"><Link href={`/staff/calendar?m=${shift(-1)}`} className="btn-outline !py-1.5 !text-[11px]">← Prev</Link><Link href="/staff/calendar" className="btn-outline !py-1.5 !text-[11px]">Today</Link><Link href={`/staff/calendar?m=${shift(1)}`} className="btn-outline !py-1.5 !text-[11px]">Next →</Link></div>
      </div>
      <p className="text-xs text-faint"><span className="mr-3 inline-block h-2.5 w-2.5 rounded-sm bg-violet-300" /> Appointments <span className="mx-3 inline-block h-2.5 w-2.5 rounded-sm bg-amber-300" /> Trials / fittings <span className="mx-3 inline-block h-2.5 w-2.5 rounded-sm bg-teal-300" /> Deliveries</p>
      <div className="overflow-x-auto"><div className="grid min-w-[640px] grid-cols-7 gap-px rounded-lg border border-line bg-line text-xs">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="bg-soft p-2 text-center font-bold text-faint">{d}</div>)}
        {Array.from({ length: lead }).map((_, i) => <div key={`e${i}`} className="bg-white" />)}
        {Array.from({ length: days }, (_, i) => i + 1).map((n) => {
          const key = byDay(n);
          const dl = lines.filter((l) => l.deliveryDate?.toISOString().slice(0, 10) === key);
          const tr = trials.filter((l) => l.trialDate?.toISOString().slice(0, 10) === key);
          const ap = appts.filter((a) => tz(a.at) === key);
          return (
            <div key={n} className={`min-h-[84px] bg-white p-1.5 ${key === today ? "ring-2 ring-inset ring-brand" : ""}`}>
              <p className="mb-1 font-bold text-muted">{n}</p>
              {ap.map((a) => <p key={a.id} className="mb-0.5 truncate rounded bg-violet-100 px-1 text-violet-800" title={a.note ?? ""}>{a.at.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })} {a.clientName}</p>)}
              {tr.map((l) => <Link key={l.id} href={`/staff/orders/${l.orderId}`} className="mb-0.5 block truncate rounded bg-amber-100 px-1 text-amber-800">Trial #{l.order.number} {l.order.client.name}</Link>)}
              {dl.map((l) => <Link key={l.id} href={`/staff/orders/${l.orderId}`} className="mb-0.5 block truncate rounded bg-teal-100 px-1 text-teal-800">#{l.order.number} {l.name}</Link>)}
            </div>
          );
        })}
      </div></div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-1 font-bold">Add appointment</h2>
          <p className="mb-3 text-xs text-faint">Sending someone to the customer&apos;s home? <Link href="/staff/visits" className="font-semibold text-brand">Add it under Home visits</Link>.</p>
          {sp.error && <p className="mb-2 text-sm font-semibold text-brand">Enter a name, date and time.</p>}
          <form action={addAppointment} className="grid gap-3 sm:grid-cols-2">
            <Field label="Client name *"><input name="clientName" required className={inputCls} /></Field>
            <Field label="Mobile"><input name="phone" type="tel" className={inputCls} /></Field>
            <Field label="Date *"><input name="date" type="date" required defaultValue={today} className={inputCls} /></Field>
            <Field label="Time"><input name="time" type="time" defaultValue="10:00" className={inputCls} /></Field>
            <Field label="Note" className="sm:col-span-2"><input name="note" className={inputCls} /></Field>
            <div><SubmitButton>Add</SubmitButton></div>
          </form>
        </Card>
        <Card>
          <h2 className="mb-3 font-bold">This month&apos;s appointments</h2>
          {!appts.length && <p className="text-sm text-faint">None.</p>}
          <ul className="space-y-2 text-sm">{appts.map((a) => (
            <li key={a.id} className="flex items-start justify-between gap-2"><span><b>{a.clientName}</b>{a.phone ? ` · ${a.phone}` : ""}<span className="block text-xs text-faint">{a.at.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })}{a.note ? ` · ${a.note}` : ""}</span></span>
              <form action={deleteAppointment}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="m" value={m} /><ConfirmButton ask={`Delete the appointment with ${a.clientName}?`}>Delete</ConfirmButton></form></li>
          ))}</ul>
        </Card>
      </div>
    </div>
  );
}
