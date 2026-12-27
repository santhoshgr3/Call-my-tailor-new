import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can, ACTIVE_LINE, LINE_STATUS, type LineStatus } from "@/lib/staff/shared";
import { dayDate, todayIST, showDay, daysLeft } from "@/lib/staff/format";
import { Pill, Tabs, STATUS_TONE } from "@/components/staff/ui";
import { inputCls } from "@/components/admin/ui";

const TABS: [string, string][] = [
  ["all", "All products"], ["new", "New"], ["current", "In progress"], ["delayed", "Delayed"], ["today", "Due today"],
  ["soon", "Next 5 days"], ["alteration", "Alteration"], ["rush", "Rush"], ["hold", "Hold"], ["ready", "Ready"], ["out", "Out for delivery"], ["delivered", "Delivered"],
];
const PAGE = 50;

export default async function Orders({ searchParams }: { searchParams: Promise<{ view?: string; q?: string; n?: string }> }) {
  await requireStaff(can.orders);
  const sp = await searchParams;
  const view = TABS.some(([k]) => k === sp.view) ? sp.view! : "all";
  const q = (sp.q ?? "").trim().slice(0, 60);
  const n = Math.min(1000, Math.max(PAGE, Math.round((Number(sp.n) || PAGE) / PAGE) * PAGE));
  const today = dayDate(todayIST());
  const open: Prisma.OrderLineWhereInput = { status: { in: ACTIVE_LINE } };

  const byView: Record<string, Prisma.OrderLineWhereInput> = {
    all: { status: { not: "cancelled" } },
    new: { status: "new" },
    current: { status: "current" },
    delayed: { ...open, deliveryDate: { lt: today } },
    today: { ...open, deliveryDate: today },
    soon: { ...open, deliveryDate: { gt: today, lte: dayDate(todayIST(5)) } },
    alteration: { ...open, isAlteration: true },
    rush: { ...open, rush: true },
    hold: { ...open, hold: true },
    ready: { status: "ready" },
    out: { status: "out" },
    delivered: { status: "delivered" },
  };
  const num = /^#?\d{1,8}$/.test(q) ? Number(q.replace("#", "")) : null;
  const where: Prisma.OrderLineWhereInput = q
    ? {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { description: { contains: q, mode: "insensitive" } },
          { order: { client: { name: { contains: q, mode: "insensitive" } } } },
          { order: { client: { phone: { contains: q.replace(/\D/g, "") || "x" } } } },
          ...(num ? [{ order: { number: num } }] : []),
        ],
      }
    : byView[view];

  const [lines, total] = await Promise.all([
    db.orderLine.findMany({ where, orderBy: [{ deliveryDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }], take: n, include: { order: { include: { client: true } }, tasks: { select: { status: true } } } }),
    db.orderLine.count({ where }),
  ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-brand-dark">Orders</h1>
        <Link href="/staff/orders/new" className="btn-brand !py-2 !text-[12px]">Create order</Link>
      </div>
      <form className="flex gap-2">
        <input name="q" defaultValue={q} placeholder="Search name, phone, order number or product" className={inputCls} />
        <button className="btn-outline !py-2 !text-[12px]">Search</button>
      </form>
      <Tabs tabs={TABS} active={q ? "" : view} hrefFor={(k) => `/staff/orders?view=${k}`} />
      <ul className="space-y-2 lg:hidden">
        {!lines.length && <li className="py-8 text-center text-sm text-faint">No orders here.</li>}
        {lines.map((l) => {
          const d = ACTIVE_LINE.includes(l.status) ? daysLeft(l.deliveryDate) : null;
          return (
            <li key={l.id}>
              <Link href={`/staff/orders/${l.orderId}`} className="block rounded-xl border border-line bg-white p-4">
                <span className="flex items-start justify-between gap-3"><b className="min-w-0 truncate">#{l.order.number} · {l.order.client.name}</b><Pill tone={STATUS_TONE[l.status]}>{LINE_STATUS[l.status as LineStatus]}</Pill></span>
                <span className="block text-sm text-muted">{l.name}{l.qty > 1 ? ` × ${l.qty}` : ""}{l.description ? ` – ${l.description}` : ""}</span>
                <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-faint">
                  {showDay(l.deliveryDate)} {d && <Pill tone={d.tone}>{d.label}</Pill>}
                  {l.rush && <Pill tone="bg-red-100 text-red-700">Rush</Pill>}{l.hold && <Pill tone="bg-slate-200 text-slate-700">Hold</Pill>}{l.isAlteration && <Pill tone="bg-amber-100 text-amber-700">Alteration</Pill>}
                  {l.tasks.length > 0 && <span className="ml-auto">{l.tasks.filter((t) => t.status === "done").length}/{l.tasks.length} steps</span>}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="hidden overflow-x-auto rounded-xl border border-line bg-white lg:block">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-soft text-left text-xs uppercase text-faint">
            <tr><th className="p-3">Order</th><th>Client</th><th>Product</th><th>Delivery</th><th>Days left</th><th>Progress</th><th>Status</th><th /></tr>
          </thead>
          <tbody>
            {!lines.length && <tr><td colSpan={8} className="p-8 text-center text-faint">No orders here.</td></tr>}
            {lines.map((l) => {
              const d = ACTIVE_LINE.includes(l.status) ? daysLeft(l.deliveryDate) : null;
              return (
                <tr key={l.id} className="border-t border-line align-top">
                  <td className="p-3 font-semibold"><Link href={`/staff/orders/${l.orderId}`} className="text-brand">#{l.order.number}</Link></td>
                  <td className="py-3 pr-3">{l.order.client.name}<span className="block text-xs text-faint">{l.order.client.phone}</span></td>
                  <td className="py-3 pr-3">{l.name}{l.qty > 1 ? ` × ${l.qty}` : ""}<span className="block text-xs text-muted">{l.description}</span>
                    <span className="mt-1 flex flex-wrap gap-1">
                      {l.rush && <Pill tone="bg-red-100 text-red-700">Rush</Pill>}
                      {l.hold && <Pill tone="bg-slate-200 text-slate-700">Hold</Pill>}
                      {l.isAlteration && <Pill tone="bg-amber-100 text-amber-700">Alteration</Pill>}
                    </span></td>
                  <td className="py-3 pr-3 whitespace-nowrap">{showDay(l.deliveryDate)}{l.trialDate && ACTIVE_LINE.includes(l.status) && <span className="block text-xs text-faint">Trial {showDay(l.trialDate)}</span>}</td>
                  <td className="py-3 pr-3">{d && <Pill tone={d.tone}>{d.label}</Pill>}</td>
                  <td className="py-3 pr-3 text-xs">{l.tasks.length ? (<><div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-brand" style={{ width: `${Math.round((l.tasks.filter((t) => t.status === "done").length / l.tasks.length) * 100)}%` }} /></div><span className="text-faint">{l.tasks.filter((t) => t.status === "done").length}/{l.tasks.length} steps</span></>) : "—"}</td>
                  <td className="py-3 pr-3"><Pill tone={STATUS_TONE[l.status]}>{LINE_STATUS[l.status as LineStatus]}</Pill></td>
                  <td className="py-3 pr-3 whitespace-nowrap text-xs">
                    <Link href={`/staff/orders/${l.orderId}/spec/${l.id}`} className="font-semibold text-brand">Spec sheet</Link>{" · "}
                    <Link href={`/staff/orders/${l.orderId}/invoice`} className="font-semibold text-brand">Invoice</Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-center text-xs text-faint">Showing {lines.length} of {total}</p>
      {lines.length < total && (
        <div className="text-center"><Link href={`/staff/orders?view=${view}${q ? `&q=${encodeURIComponent(q)}` : ""}&n=${n + PAGE}`} className="btn-outline !py-2 !text-[12px]">More</Link></div>
      )}
    </div>
  );
}
