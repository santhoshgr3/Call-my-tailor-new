import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can } from "@/lib/staff/shared";
import { setSourcing } from "@/lib/staff/order-actions";
import { dayDate, todayIST, showDay, daysLeft } from "@/lib/staff/format";
import { Pill, Tabs } from "@/components/staff/ui";

const TONE: Record<string, string> = { needed: "bg-red-100 text-red-700", ordered: "bg-amber-100 text-amber-700", received: "bg-green-100 text-green-700" };

export default async function Sourcing({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  await requireStaff(can.sourcing);
  const v = (await searchParams).v === "done" ? "done" : "open";
  const rows = await db.sourcingItem.findMany({
    where: v === "done" ? { status: "received" } : { status: { not: "received" } },
    orderBy: [{ dueOn: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
    take: 200,
    include: { vendor: true, line: { include: { order: { include: { client: true } } } } },
  });
  void dayDate; void todayIST;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-brand-dark">Sourcing</h1>
      <p className="text-sm text-muted">Fabric and materials that must be arranged for an order. Add them from the order page.</p>
      <Tabs tabs={[["open", "To arrange"], ["done", "Received"]]} active={v} hrefFor={(k) => `/staff/sourcing?v=${k}`} />
      {!rows.length && <p className="py-8 text-center text-sm text-faint">Nothing here.</p>}
      <ul className="space-y-2">
        {rows.map((r) => {
          const d = r.status !== "received" ? daysLeft(r.dueOn) : null;
          return (
            <li key={r.id} className="rounded-lg border border-line bg-white p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <b>{r.material}</b>
                  <p className="text-xs text-faint">
                    <Link href={`/staff/orders/${r.line.orderId}`} className="text-brand">#{r.line.order.number}</Link> · {r.line.order.client.name} · {r.line.name}
                    {r.vendor ? ` · from ${r.vendor.name}` : ""} · due {showDay(r.dueOn)}
                  </p>
                </div>
                <div className="flex items-center gap-1">{d && <Pill tone={d.tone}>{d.label}</Pill>}<Pill tone={TONE[r.status]}>{r.status === "needed" ? "To arrange" : r.status === "ordered" ? "Ordered" : "Received"}</Pill></div>
              </div>
              <form action={setSourcing} className="mt-2 flex gap-1">
                <input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value="/staff/sourcing" />
                {["needed", "ordered", "received"].filter((s) => s !== r.status).map((s) => (
                  <button key={s} name="status" value={s} className="btn-outline !px-2.5 !py-1 !text-[11px]">{s === "needed" ? "Back to needed" : s === "ordered" ? "Mark ordered" : "Mark received"}</button>
                ))}
              </form>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
