import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can } from "@/lib/staff/shared";
import { assignTask, taskAction } from "@/lib/staff/order-actions";
import { getShop } from "@/lib/staff/data";
import { showDay, daysLeft } from "@/lib/staff/format";
import { Pill, Tabs, Notice } from "@/components/staff/ui";
import { parseList } from "@/lib/staff/shared";

const TONE: Record<string, string> = { pending: "bg-slate-100 text-slate-600", assigned: "bg-violet-100 text-violet-700", in_progress: "bg-blue-100 text-blue-700", done: "bg-green-100 text-green-700" };
const LABEL: Record<string, string> = { pending: "Not assigned", assigned: "Assigned", in_progress: "In progress", done: "Done" };

export default async function Tasks({ searchParams }: { searchParams: Promise<{ t?: string; v?: string; error?: string }> }) {
  const me = await requireStaff();
  const sp = await searchParams;
  const all = can.assign(me.role);
  const view = sp.v === "done" ? "done" : sp.v === "mine" ? "mine" : "open";
  const shop = await getShop();
  const where: Prisma.StaffTaskWhereInput = {
    ...(all ? (view === "mine" ? { assignedToId: me.id } : {}) : { assignedToId: me.id }),
    ...(view === "done" ? { status: "done" } : { status: { not: "done" } }),
    ...(sp.t && shop.tasks.includes(sp.t) ? { name: sp.t } : {}),
    line: { status: { notIn: ["cancelled", "delivered"] } },
  };
  const [tasks, staff] = await Promise.all([
    db.staffTask.findMany({
      where: view === "done" ? { ...where, line: {} } : where,
      orderBy: [{ line: { deliveryDate: { sort: "asc", nulls: "last" } } }, { seq: "asc" }],
      take: 300,
      include: { assignedTo: { select: { name: true } }, line: { include: { order: { include: { client: true } }, tasks: { select: { seq: true, status: true, name: true } } } } },
    }),
    all ? db.staff.findMany({ where: { isActive: true }, select: { id: true, name: true, workRole: { select: { tasks: true } } }, orderBy: { name: "asc" } }) : Promise.resolve([]),
  ]);
  const href = (t: string, v = view) => `/staff/tasks?v=${v}${t ? `&t=${encodeURIComponent(t)}` : ""}`;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-brand-dark">{all ? "Tasks" : "My tasks"}</h1>
      <Notice error={sp.error} errors={{ wait: "The previous step has to be finished first." }} />
      <Tabs tabs={all ? [["open", "Open"], ["mine", "Mine"], ["done", "Completed"]] : [["open", "To do"], ["done", "Completed"]]} active={view} hrefFor={(k) => href(sp.t ?? "", k)} />
      {all && <Tabs tabs={[["", "All steps"], ...shop.tasks.map((t) => [t, t] as [string, string])]} active={sp.t ?? ""} hrefFor={(k) => href(k)} />}
      {!tasks.length && <p className="py-10 text-center text-sm text-faint">No tasks here.</p>}
      <ul className="space-y-2">
        {tasks.map((t) => {
          const l = t.line;
          const waiting = l.tasks.some((x) => x.seq < t.seq && x.status !== "done");
          const prev = [...l.tasks].filter((x) => x.seq < t.seq).sort((a, b) => b.seq - a.seq)[0];
          const d = daysLeft(l.deliveryDate);
          const choices = staff.filter((s) => parseList(s.workRole?.tasks).includes(t.name));
          return (
            <li key={t.id} className="rounded-lg border border-line bg-white p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <b>{t.name}</b> <span className="text-muted">· {l.name}{l.description ? ` – ${l.description}` : ""}</span>
                  <p className="text-xs text-faint">
                    {all || can.seeContact(me.role) ? <Link href={`/staff/orders/${l.orderId}`} className="text-brand">#{l.order.number}</Link> : `#${l.order.number}`} · {l.order.client.name} · Delivery {showDay(l.deliveryDate)}
                    {l.rush && <b className="ml-1 text-red-600">RUSH</b>}
                  </p>
                  {prev && <p className="text-xs text-faint">Previous step: {prev.name} — {prev.status === "done" ? "completed" : "not finished"}</p>}
                </div>
                <div className="flex items-center gap-1">{d && <Pill tone={d.tone}>{d.label}</Pill>}<Pill tone={TONE[t.status]}>{LABEL[t.status]}</Pill></div>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {all && t.status !== "done" ? (
                  <form action={assignTask} className="flex gap-1">
                    <input type="hidden" name="taskId" value={t.id} /><input type="hidden" name="back" value={href(sp.t ?? "")} />
                    <select name="staffId" defaultValue={t.assignedToId ?? ""} className="rounded border border-line px-1.5 py-1 text-xs">
                      <option value="">Unassigned</option>
                      {(choices.length ? choices : staff).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                    <button className="btn-outline !px-2 !py-1 !text-[11px]">Set</button>
                  </form>
                ) : <span className="text-xs text-muted">{t.assignedTo?.name}</span>}
                {t.status !== "done" && (
                  <form action={taskAction} className="flex gap-1">
                    <input type="hidden" name="taskId" value={t.id} /><input type="hidden" name="back" value={href(sp.t ?? "")} />
                    {waiting ? <span className="text-xs text-faint">Waiting for previous step</span> : (<>
                      {t.status !== "in_progress" && <button name="act" value="start" className="btn-outline !px-2.5 !py-1 !text-[11px]">Start</button>}
                      <button name="act" value="done" className="btn-brand !px-2.5 !py-1 !text-[11px]">Done</button>
                    </>)}
                  </form>
                )}
                <Link href={`/staff/orders/${l.orderId}/spec/${l.id}`} className="text-xs font-semibold text-brand">Spec sheet</Link>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
