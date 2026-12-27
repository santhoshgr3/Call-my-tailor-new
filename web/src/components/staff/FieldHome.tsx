import Link from "next/link";
import { db } from "@/lib/db";
import { can } from "@/lib/staff/shared";
import { checkIn, checkOut } from "@/lib/staff/misc-actions";
import { clock, rupees, todayIST } from "@/lib/staff/format";
import { bookingItems } from "@/lib/staff/visits";
import { CheckInButton } from "./CheckInButton";
import { DraftNotice } from "./DraftBits";
import { MyOrderList, myOrders } from "./MyOrderList";
import { VisitCard } from "./VisitCard";

/** First screen for field staff: check in, today's visits, take an order. */
export async function FieldHome({ me }: { me: { id: string; name: string; role: string } }) {
  const day = todayIST();
  const start = new Date(`${day}T00:00:00+05:30`);
  const end = new Date(`${todayIST(1)}T00:00:00+05:30`);
  const [att, visits, cash, tasks, recent, todays] = await Promise.all([
    db.attendance.findUnique({ where: { staffId_day: { staffId: me.id, day } } }),
    db.appointment.findMany({ where: { assignedToId: me.id, status: "planned", at: { lt: end } }, orderBy: { at: "asc" }, take: 30, include: { assignedTo: { select: { name: true, phone: true } } } }),
    db.payment.aggregate({ where: { receivedById: me.id, mode: "cash", handedOverAt: null }, _sum: { amount: true } }),
    db.staffTask.count({ where: { assignedToId: me.id, status: { not: "done" }, line: { status: { notIn: ["cancelled", "delivered"] } } } }),
    myOrders(me.id, 5),
    db.staffOrder.count({ where: { takenById: me.id, createdAt: { gte: start, lt: end } } }),
  ]);
  const items = await bookingItems(visits.map((v) => v.bookingId));
  const held = cash._sum.amount ?? 0;
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-bold text-brand-dark">Hello {me.name.split(" ")[0]}</h1>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white p-4">
        {att?.status === "leave" ? <p className="font-semibold">You are on leave today.</p> : att?.checkIn && !att.checkOut ? (
          <><p className="text-sm">At work since <b>{clock(att.checkIn)}</b></p><form action={checkOut}><button className="btn-outline">Check out</button></form></>
        ) : (
          <><div><p className="font-semibold">{att?.checkOut ? `Checked out at ${clock(att.checkOut)}` : "Start your day"}</p><p className="text-xs text-faint">Works anywhere. Your location at that moment is saved for the admin.</p></div><CheckInButton action={checkIn} label={att?.checkOut ? "Check in again" : "Check in"} /></>
        )}
      </div>

      <DraftNotice staffId={me.id} />
      <Link href="/staff/orders/new" className="btn-brand min-h-14 w-full !text-base">+ Take a new order</Link>

      <div className="grid grid-cols-3 gap-2 text-center">
        <Link href="/staff/visits" className="rounded-xl border border-line bg-white p-3 text-xs text-faint">Visits left<b className="block text-xl text-ink">{visits.length}</b></Link>
        <Link href="/staff/my-orders" className="rounded-xl border border-line bg-white p-3 text-xs text-faint">Orders today<b className="block text-xl text-ink">{todays}</b></Link>
        <p className="rounded-xl border border-line bg-white p-3 text-xs text-faint">Cash with you<b className="block text-xl text-ink">{rupees(held)}</b></p>
      </div>
      {tasks > 0 && <Link href="/staff/tasks" className="block rounded-xl border border-line bg-white p-4 text-sm font-semibold">You also have {tasks} workshop task{tasks === 1 ? "" : "s"} <span className="text-brand">Open</span></Link>}

      <section className="space-y-2">
        <h2 className="font-bold">Visits to do</h2>
        {!visits.length && <p className="rounded-xl border border-dashed border-line p-5 text-center text-sm text-faint">No visits left for today.</p>}
        <ul className="space-y-3">{visits.map((v) => <VisitCard key={v.id} v={v} office={can.orders(me.role)} items={items.get(v.bookingId ?? "")} showDay={v.at < start} />)}</ul>
      </section>
      <section className="space-y-2">
        <h2 className="font-bold">Your latest orders</h2>
        <MyOrderList orders={recent} empty="Orders you take will appear here." />
      </section>
    </div>
  );
}
