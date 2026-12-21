import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can, isStage, OPEN_STAGES, STAGES, type Stage } from "@/lib/staff/shared";
import { rupees, showDay, isoDay, todayIST } from "@/lib/staff/format";
import { inputCls } from "@/components/admin/ui";

export default async function Jobs({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; q?: string }>;
}) {
  const me = await requireStaff();
  const sp = await searchParams;
  const view = sp.view ?? "open";
  const q = (sp.q ?? "").trim().slice(0, 60);
  const today = todayIST();
  const mine: Prisma.WorkOrderWhereInput = can.seeAllOrders(me.role) ? {} : { assignedToId: me.id };
  const open: Prisma.WorkOrderWhereInput = { stage: { in: OPEN_STAGES } };

  const byView: Prisma.WorkOrderWhereInput =
    view === "today"
      ? { ...open, dueDate: new Date(today) }
      : view === "overdue"
        ? { ...open, dueDate: { lt: new Date(today) } }
        : view === "all"
          ? {}
          : isStage(view)
            ? { stage: view }
            : open;
  const search: Prisma.WorkOrderWhereInput = q
    ? {
        OR: [
          { customerName: { contains: q, mode: "insensitive" } },
          ...(can.seeContact(me.role) ? [{ phone: { contains: q } }] : []),
          ...(/^#?\d{1,8}$/.test(q) ? [{ number: Number(q.replace("#", "")) }] : []),
        ],
      }
    : {};

  const [jobs, openCount, todayCount, overdueCount] = await Promise.all([
    db.workOrder.findMany({
      where: { AND: [mine, q ? search : byView] },
      include: { assignedTo: { select: { name: true } } },
      orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { number: "desc" }],
      take: 200,
    }),
    db.workOrder.count({ where: { AND: [mine, open] } }),
    db.workOrder.count({ where: { AND: [mine, open, { dueDate: new Date(today) }] } }),
    db.workOrder.count({ where: { AND: [mine, open, { dueDate: { lt: new Date(today) } }] } }),
  ]);

  const tabs = [
    ["open", `Open (${openCount})`],
    ["today", `Due today (${todayCount})`],
    ["overdue", `Overdue (${overdueCount})`],
    ...Object.entries(STAGES),
    ["all", "All"],
  ];

  return (
    <div className="space-y-4">
      <form className="flex gap-2">
        <input name="q" defaultValue={q} placeholder={can.seeContact(me.role) ? "Name, phone or job number" : "Name or job number"} className={inputCls} />
        <button className="btn-outline !py-2 !text-[12px]">Search</button>
      </form>
      <div className="flex gap-1 overflow-x-auto pb-1">
        {tabs.map(([k, label]) => (
          <Link key={k} href={`/staff?view=${k}`} className={`whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold ${!q && view === k ? "border-brand bg-brand text-white" : "border-line bg-white text-muted"}`}>
            {label}
          </Link>
        ))}
      </div>
      {!jobs.length && <p className="py-8 text-center text-sm text-faint">No jobs here.</p>}
      <ul className="space-y-2">
        {jobs.map((j) => {
          const late = OPEN_STAGES.includes(j.stage) && j.dueDate && isoDay(j.dueDate) < today;
          return (
            <li key={j.id}>
              <Link href={`/staff/orders/${j.id}`} className="block rounded-lg border border-line bg-white p-3 hover:border-brand">
                <div className="flex items-start justify-between gap-2">
                  <b className="text-ink">#{j.number} · {j.customerName}</b>
                  <span className="shrink-0 rounded-full bg-[#f1f1f1] px-2 py-0.5 text-[11px] font-bold">{STAGES[j.stage as Stage] ?? j.stage}</span>
                </div>
                <p className="mt-1 line-clamp-2 whitespace-pre-line text-[13px] text-muted">{j.garments}</p>
                <p className="mt-1 text-xs text-faint">
                  <span className={late ? "font-bold text-brand" : ""}>Delivery: {showDay(j.dueDate)}{late ? " (late)" : ""}</span>
                  {" · "}
                  {j.assignedTo?.name ?? "Not assigned"}
                  {can.seeMoney(me.role) && j.total > j.advance && ` · Balance ${rupees(j.total - j.advance)}`}
                </p>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
