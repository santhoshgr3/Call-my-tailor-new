import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can, USER_TYPES, type UserType } from "@/lib/staff/shared";
import { balances } from "@/lib/staff/data";
import { receiveCash } from "@/lib/staff/visit-actions";
import { clock, rupees, todayIST } from "@/lib/staff/format";
import { Card, SubmitButton } from "@/components/admin/ui";
import { Notice, Pill, Tabs, Tile } from "@/components/staff/ui";
import { mapLink } from "@/components/staff/VisitCard";

const RANGE: Record<string, string> = { today: "Today", week: "Last 7 days", month: "This month" };

/** Who took which orders, what they collected, and field cash still to reach the shop. */
export default async function Team({ searchParams }: { searchParams: Promise<{ r?: string; saved?: string }> }) {
  await requireStaff(can.team);
  const sp = await searchParams;
  const r = sp.r && Object.hasOwn(RANGE, sp.r) ? sp.r : "today";
  const day = todayIST();
  const fromDay = r === "today" ? day : r === "week" ? todayIST(-6) : `${day.slice(0, 7)}-01`;
  const from = new Date(`${fromDay}T00:00:00+05:30`);
  const until = new Date(`${todayIST(1)}T00:00:00+05:30`);
  const [staff, orders, pays, visits, att, cash] = await Promise.all([
    db.staff.findMany({ where: { isActive: true }, select: { id: true, name: true, role: true, phone: true }, orderBy: { name: "asc" } }),
    db.staffOrder.findMany({ where: { takenById: { not: null }, createdAt: { gte: from } }, select: { id: true, takenById: true } }),
    db.payment.groupBy({ by: ["receivedById", "mode"], where: { receivedById: { not: null }, createdAt: { gte: from } }, _sum: { amount: true } }),
    db.appointment.groupBy({ by: ["assignedToId", "status"], where: { assignedToId: { not: null }, at: { gte: from, lt: until } }, _count: true }),
    db.attendance.findMany({ where: { day } }),
    db.payment.findMany({ where: { receivedById: { not: null }, receivedBy: { role: "field" }, mode: "cash", handedOverAt: null }, select: { id: true, amount: true, receivedById: true }, orderBy: { createdAt: "asc" }, take: 5000 }),
  ]);
  const bal = orders.length ? await balances(orders.map((o) => o.id)) : new Map<string, { total: number }>();
  const rows = staff.map((s) => {
    const mine = orders.filter((o) => o.takenById === s.id);
    const got = pays.filter((p) => p.receivedById === s.id);
    const sum = (f: (m: string) => boolean) => got.filter((p) => f(p.mode)).reduce((n, p) => n + (p._sum.amount ?? 0), 0);
    const vis = visits.filter((v) => v.assignedToId === s.id);
    const held = cash.filter((c) => c.receivedById === s.id);
    return {
      ...s, orders: mine.length, value: mine.reduce((n, o) => n + (bal.get(o.id)?.total ?? 0), 0),
      cash: sum((m) => m === "cash"), other: sum((m) => m !== "cash"),
      visits: vis.reduce((n, v) => n + v._count, 0), done: vis.filter((v) => v.status === "done").reduce((n, v) => n + v._count, 0),
      held: held.reduce((n, c) => n + c.amount, 0), heldIds: held.map((c) => c.id), a: att.find((x) => x.staffId === s.id),
    };
  }).sort((a, b) => Number(b.role === "field") - Number(a.role === "field") || b.value - a.value);
  const total = (k: "orders" | "value" | "cash" | "other" | "held") => rows.reduce((n, x) => n + x[k], 0);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-brand-dark">Team</h1>
      <Notice saved={sp.saved} />
      <Tabs tabs={Object.entries(RANGE)} active={r} hrefFor={(k) => `/staff/team?r=${k}`} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Orders taken" value={total("orders")} />
        <Tile label="Order value" value={rupees(total("value"))} />
        <Tile label="Money received" value={rupees(total("cash") + total("other"))} sub={`${rupees(total("cash"))} in cash`} />
        <Tile label="Cash with field staff" value={rupees(total("held"))} sub="Not yet given to the shop" tone={total("held") ? "!border-amber-300 !bg-amber-50" : ""} />
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        {rows.map((s) => (
          <Card key={s.id} className="!p-4">
            <div className="flex items-start justify-between gap-2">
              <div><b>{s.name}</b><p className="text-xs text-faint">{USER_TYPES[s.role as UserType] ?? s.role}</p></div>
              <div className="text-right">
                {s.a?.status === "leave" ? <Pill tone="bg-red-100 text-red-700">On leave</Pill> : s.a?.checkIn && !s.a.checkOut ? <Pill tone="bg-green-100 text-green-700">In since {clock(s.a.checkIn)}</Pill> : s.a?.checkOut ? <Pill>Left {clock(s.a.checkOut)}</Pill> : <Pill>Not checked in</Pill>}
                {s.a?.geo && <a href={mapLink(s.a.geo)} target="_blank" rel="noreferrer" className="mt-1 block text-xs font-semibold text-brand">Checked in here</a>}
              </div>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
              {([["Orders", `${s.orders}`], ["Value", rupees(s.value)], ["Received", rupees(s.cash + s.other)], ["Visits done", s.visits ? `${s.done} of ${s.visits}` : "none"]] as const).map(([k, v]) => <div key={k}><dt className="text-xs text-faint">{k}</dt><dd className="font-bold">{v}</dd></div>)}
            </dl>
            {s.held > 0 && (
              <form action={receiveCash} className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 p-3 text-sm">
                <input type="hidden" name="staffId" value={s.id} /><input type="hidden" name="ids" value={s.heldIds.join(",")} />
                <span>Has <b>{rupees(s.held)}</b> cash to give to the shop</span>
                <SubmitButton className="btn-brand !px-3 !py-1.5 !text-[12px]">I received {rupees(s.held)}</SubmitButton>
              </form>
            )}
          </Card>
        ))}
      </div>
      <p className="text-xs text-faint">Counts start from orders and payments saved after this page was added.</p>
    </div>
  );
}
