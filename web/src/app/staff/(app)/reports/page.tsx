import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can, ACTIVE_LINE } from "@/lib/staff/shared";
import { balances } from "@/lib/staff/data";
import { dayDate, rupees, todayIST } from "@/lib/staff/format";
import { Card, inputCls } from "@/components/admin/ui";
import { Tile } from "@/components/staff/ui";

const months = (n: number) => Array.from({ length: n }, (_, i) => { const d = new Date(Date.UTC(+todayIST().slice(0, 4), +todayIST().slice(5, 7) - 1 - i, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; });

const Table = ({ title, rows }: { title: string; rows: [string, string | number][] }) => (
  <Card><h2 className="mb-2 font-bold">{title}</h2>{!rows.length && <p className="text-sm text-faint">No data.</p>}<ul className="divide-y divide-line text-sm">{rows.map(([a, b]) => <li key={a} className="flex justify-between py-1.5"><span>{a}</span><b>{b}</b></li>)}</ul></Card>
);

export default async function Reports({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  await requireStaff(can.reports);
  const m = /^\d{4}-\d{2}$/.test((await searchParams).m ?? "") ? (await searchParams).m! : todayIST().slice(0, 7);
  const from = new Date(`${m}-01T00:00:00+05:30`);
  const to = new Date(new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 1)).toISOString().slice(0, 10) + "T00:00:00+05:30");
  const [orders, pays, exp, vendorPaid, slips, tasksDone, delivered, bal, open] = await Promise.all([
    db.staffOrder.findMany({ where: { createdAt: { gte: from, lt: to } }, select: { id: true, source: true, discount: true, lines: { where: { status: { not: "cancelled" } }, select: { name: true, qty: true, price: true } } } }),
    db.payment.aggregate({ _sum: { amount: true }, where: { createdAt: { gte: from, lt: to } } }),
    db.expense.aggregate({ _sum: { amount: true }, where: { day: { startsWith: m } } }),
    db.poPayment.aggregate({ _sum: { amount: true }, where: { createdAt: { gte: from, lt: to } } }),
    db.payslip.aggregate({ _sum: { net: true }, where: { status: "paid", paidOn: { startsWith: m } } }),
    db.staffTask.findMany({ where: { status: "done", doneAt: { gte: from, lt: to } }, select: { name: true, rate: true, assignedTo: { select: { name: true } }, line: { select: { qty: true } } } }),
    db.orderLine.findMany({ where: { status: "delivered", OR: [{ deliveredAt: { gte: from, lt: to } }, { deliveredAt: null, deliveryDate: { gte: dayDate(`${m}-01`), lt: to } }] }, select: { id: true } }),
    balances(),
    db.orderLine.count({ where: { status: { in: ACTIVE_LINE }, deliveryDate: { lt: dayDate(todayIST()) } } }),
  ]);
  const billed = orders.reduce((s, o) => s + Math.max(0, o.lines.reduce((a, l) => a + l.price * l.qty, 0) - o.discount), 0);
  const received = pays._sum.amount ?? 0, spent = (exp._sum.amount ?? 0) + (vendorPaid._sum.amount ?? 0) + (slips._sum.net ?? 0);
  const receivable = [...bal.values()].reduce((s, b) => s + b.due, 0);
  const by = (pick: (o: (typeof orders)[number]) => [string, number][]) => {
    const r = new Map<string, number>(); orders.forEach((o) => pick(o).forEach(([k, v]) => r.set(k, (r.get(k) ?? 0) + v))); return [...r].sort((a, b) => b[1] - a[1]).slice(0, 8);
  };
  const garments = by((o) => o.lines.map((l) => [l.name, l.qty] as [string, number]));
  const sources = by((o) => [[o.source, 1]]);
  const work = new Map<string, { n: number; earn: number }>();
  tasksDone.forEach((t) => { const k = t.assignedTo?.name ?? "Outside vendor"; const w = work.get(k) ?? { n: 0, earn: 0 }; w.n += 1; w.earn += t.rate * t.line.qty; work.set(k, w); });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-bold text-brand-dark">Reports</h1>
        <form className="flex gap-2"><select name="m" defaultValue={m} className={`${inputCls} !w-auto`}>{months(12).map((x) => <option key={x}>{x}</option>)}</select><button className="btn-outline !py-2 !text-[12px]">Show</button></form></div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Orders taken" value={orders.length} sub={`${rupees(billed)} billed`} />
        <Tile label="Money received" value={rupees(received)} tone="!bg-green-50" />
        <Tile label="Money spent" value={rupees(spent)} sub="expenses + vendors + salaries" tone="!bg-amber-50" />
        <Tile label="Cash result" value={rupees(received - spent)} tone={received - spent < 0 ? "!bg-red-50" : "!bg-sky-50"} />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Tile label="Customers owe (all time)" value={rupees(receivable)} /><Tile label="Delivered in the month" value={delivered.length} /><Tile label="Overdue now" value={open} tone={open ? "!bg-red-50" : ""} /><Tile label="Steps completed" value={tasksDone.length} /></div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Table title="Most ordered garments" rows={garments} />
        <Table title="Where orders come from" rows={sources} />
        <Table title="Work done by employee" rows={[...work].sort((a, b) => b[1].n - a[1].n).map(([k, v]) => [k, `${v.n} steps · ${rupees(v.earn)}`])} />
      </div>
      <p className="text-xs text-faint">&quot;Money spent&quot; adds Expenses, payments to vendors and salary slips marked paid in the month.</p>
    </div>
  );
}
