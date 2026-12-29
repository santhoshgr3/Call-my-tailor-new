import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can, ACTIVE_LINE } from "@/lib/staff/shared";
import { balances } from "@/lib/staff/data";
import { dayDate, todayIST, showDay, daysLeft } from "@/lib/staff/format";
import { inputCls } from "@/components/admin/ui";
import { Tile, Pill } from "@/components/staff/ui";
import { FieldHome } from "@/components/staff/FieldHome";
import { DraftNotice } from "@/components/staff/DraftBits";
import { bookingsWaiting } from "@/lib/staff/visits";

export default async function Dashboard() {
  const me = await requireStaff();
  if (can.field(me.role)) return <FieldHome me={me} />;
  if (!can.orders(me.role)) redirect("/staff/tasks");
  const today = dayDate(todayIST());
  const in5 = dayDate(todayIST(5));
  const monthStart = dayDate(todayIST().slice(0, 7) + "-01");
  const open = { status: { in: ACTIVE_LINE } };

  const [trialsSoon, readyList, sourceDue, outDue, totalLines, newThisMonth, pendingDeliveries, dueToday, overdue, dueSoon, due, bal, apptToday, waiting, freeTasks, noOne] = await Promise.all([
    db.orderLine.findMany({ where: { ...open, trialDate: { gte: today, lte: in5 } }, orderBy: { trialDate: "asc" }, take: 6, include: { order: { include: { client: true } } } }),
    db.orderLine.findMany({ where: { status: "ready" }, orderBy: { createdAt: "asc" }, take: 6, include: { order: { include: { client: true } } } }),
    db.sourcingItem.findMany({ where: { status: { not: "received" }, dueOn: { lte: in5 } }, orderBy: { dueOn: "asc" }, take: 6, include: { line: { select: { orderId: true, order: { select: { number: true } } } } } }),
    db.staffTask.findMany({ where: { vendorId: { not: null }, status: { not: "done" } }, orderBy: { dueOn: { sort: "asc", nulls: "last" } }, take: 6, include: { vendor: { select: { name: true } }, line: { select: { name: true, orderId: true, order: { select: { number: true } } } } } }),
    db.orderLine.count({ where: { status: { not: "cancelled" } } }),
    db.orderLine.count({ where: { status: { not: "cancelled" }, createdAt: { gte: monthStart } } }),
    db.orderLine.count({ where: open }),
    db.orderLine.count({ where: { ...open, deliveryDate: today } }),
    db.orderLine.count({ where: { ...open, deliveryDate: { lt: today } } }),
    db.orderLine.count({ where: { ...open, deliveryDate: { gt: today, lte: in5 } } }),
    db.orderLine.findMany({ where: open, orderBy: [{ deliveryDate: { sort: "asc", nulls: "last" } }], take: 8, include: { order: { include: { client: true } } } }),
    balances(),
    db.appointment.count({ where: { at: { gte: new Date(`${todayIST()}T00:00:00+05:30`), lt: new Date(`${todayIST(1)}T00:00:00+05:30`) } } }),
    bookingsWaiting(),
    db.staffTask.count({ where: { assignedToId: null, vendorId: null, status: "pending", line: { status: { in: ["new", "current"] } } } }),
    db.appointment.count({ where: { status: "planned", assignedToId: null, address: { not: null } } }),
  ]);
  const unassigned = waiting.length + noOne;
  const pendingBills = [...bal.values()].filter((b) => b.due > 0).length;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-brand-dark">Dashboard</h1>
      <DraftNotice staffId={me.id} />
      <form action="/staff/orders" className="flex gap-2">
        <input name="q" type="search" placeholder="Find an order: name, phone or order number" aria-label="Find an order" className={inputCls} />
        <button className="btn-outline !py-2 !text-[12px]">Search</button>
      </form>
      {unassigned > 0 && (
        <Link href="/staff/visits" className="flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
          <span>{unassigned} home visit{unassigned === 1 ? "" : "s"} with nobody assigned</span><span className="shrink-0 text-brand">Assign</span>
        </Link>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Link href="/staff/orders"><Tile label="Items ordered" value={totalLines} sub={`${newThisMonth} this month`} /></Link>
        <Link href="/staff/tasks?v=free"><Tile label="Work with nobody assigned" value={freeTasks} sub={`${pendingDeliveries} items still to deliver`} tone={freeTasks ? "!border-amber-300 !bg-amber-50" : ""} /></Link>
        <Link href="/staff/billing"><Tile label="Pending bills" value={pendingBills} sub={pendingBills ? "Needs attention" : "All clear"} /></Link>
        <Link href="/staff/visits"><Tile label="Visits &amp; appointments" value={apptToday} sub="Today's schedule" /></Link>
      </div>
      <div className="grid gap-5 lg:grid-cols-[1fr_260px]">
        <div className="rounded-xl border border-line bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-bold">Due orders</h2>
            <Link href="/staff/orders" className="text-sm font-semibold text-brand">View all</Link>
          </div>
          {!due.length && <p className="py-6 text-center text-sm text-faint">Nothing pending.</p>}
          <ul className="divide-y divide-line">
            {due.map((l) => {
              const d = daysLeft(l.deliveryDate);
              return (
                <li key={l.id}>
                  <Link href={`/staff/orders/${l.orderId}`} className="flex items-center justify-between gap-3 py-2.5 hover:text-brand">
                    <span className="min-w-0">
                      <b className="block truncate text-ink">#{l.order.number} · {l.order.client.name}</b>
                      <span className="block truncate text-xs text-muted">{l.name}{l.description ? ` – ${l.description}` : ""}</span>
                    </span>
                    <span className="shrink-0 text-right text-xs">
                      {showDay(l.deliveryDate)}
                      {d && <span className="mt-0.5 block"><Pill tone={d.tone}>{d.label}</Pill></span>}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="space-y-3">
          <h2 className="font-bold">Requires action</h2>
          <Link href="/staff/orders?view=delayed" className="block"><Tile label="Overdue orders" value={overdue} tone="!border-red-200 !bg-red-50" /></Link>
          <Link href="/staff/orders?view=today" className="block"><Tile label="Due today" value={dueToday} tone="!border-orange-200 !bg-orange-50" /></Link>
          <Link href="/staff/orders?view=soon" className="block"><Tile label="Due in next 5 days" value={dueSoon} tone="!border-amber-200 !bg-amber-50" /></Link>
          <div className="rounded-xl border border-line bg-white p-3">
            <p className="mb-1 text-xs font-bold text-faint">Trials in next 5 days</p>
            {!trialsSoon.length && <p className="text-xs text-faint">No fittings coming up.</p>}
            {trialsSoon.map((l) => <Link key={l.id} href={`/staff/orders/${l.orderId}`} className="block truncate py-0.5 text-xs hover:text-brand">{showDay(l.trialDate)} · #{l.order.number} {l.order.client.name} · {l.name}</Link>)}
          </div>
          <div className="rounded-xl border border-line bg-white p-3">
            <p className="mb-1 flex justify-between text-xs font-bold text-faint"><span>Ready to hand over</span><Link href="/staff/orders?view=ready" className="text-brand">All</Link></p>
            {!readyList.length && <p className="text-xs text-faint">Nothing waiting.</p>}
            {readyList.map((l) => <Link key={l.id} href={`/staff/orders/${l.orderId}`} className="block truncate py-0.5 text-xs hover:text-brand">#{l.order.number} {l.order.client.name} · {l.name}</Link>)}
          </div>
          <div className="rounded-xl border border-line bg-white p-3">
            <p className="mb-1 flex justify-between text-xs font-bold text-faint"><span>Sourcing due soon</span><Link href="/staff/sourcing" className="text-brand">All</Link></p>
            {!sourceDue.length && <p className="text-xs text-faint">Nothing due.</p>}
            {sourceDue.map((m) => <Link key={m.id} href={`/staff/orders/${m.line.orderId}`} className="block truncate py-0.5 text-xs hover:text-brand">#{m.line.order.number} · {m.material} · {showDay(m.dueOn)}</Link>)}
          </div>
          <div className="rounded-xl border border-line bg-white p-3">
            <p className="mb-1 text-xs font-bold text-faint">Outsourcing reminders</p>
            {!outDue.length && <p className="text-xs text-faint">Nothing outside.</p>}
            {outDue.map((t) => <Link key={t.id} href={`/staff/orders/${t.line.orderId}`} className="block truncate py-0.5 text-xs hover:text-brand">#{t.line.order.number} · {t.name} @ {t.vendor?.name} · {showDay(t.dueOn)}</Link>)}
          </div>
        </div>
      </div>
    </div>
  );
}
