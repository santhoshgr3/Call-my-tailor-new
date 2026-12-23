import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can } from "@/lib/staff/shared";
import { balances } from "@/lib/staff/data";
import { rupees, showDay } from "@/lib/staff/format";
import { inputCls } from "@/components/admin/ui";

export default async function Clients({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireStaff(can.clients);
  const q = ((await searchParams).q ?? "").trim().slice(0, 60);
  const clients = await db.client.findMany({
    where: q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { phone: { contains: q.replace(/\D/g, "") || "x" } }] } : {},
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { orders: { select: { id: true, createdAt: true } } },
  });
  const bal = await balances(clients.flatMap((c) => c.orders.map((o) => o.id)));
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-brand-dark">Clients</h1>
      <form className="flex gap-2"><input name="q" defaultValue={q} placeholder="Search name or phone" className={inputCls} /><button className="btn-outline !py-2 !text-[12px]">Search</button></form>
      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-soft text-left text-xs uppercase text-faint"><tr><th className="p-3">Client</th><th>Phone</th><th>Orders</th><th>Billed</th><th>Balance</th><th>Last order</th></tr></thead>
          <tbody>
            {!clients.length && <tr><td colSpan={6} className="p-8 text-center text-faint">No clients yet. They are added when you create an order.</td></tr>}
            {clients.map((c) => {
              const t = c.orders.reduce((s, o) => s + (bal.get(o.id)?.total ?? 0), 0);
              const due = c.orders.reduce((s, o) => s + (bal.get(o.id)?.due ?? 0), 0);
              const last = c.orders.map((o) => o.createdAt).sort((a, b) => b.getTime() - a.getTime())[0];
              return (
                <tr key={c.id} className="border-t border-line">
                  <td className="p-3 font-semibold"><Link href={`/staff/orders?q=${c.phone}`} className="text-brand">{c.name}</Link>{c.address && <span className="block text-xs font-normal text-faint">{c.address}</span>}</td>
                  <td>{c.phone}</td><td>{c.orders.length}</td><td>{rupees(t)}</td><td className={due ? "font-bold text-brand" : ""}>{rupees(due)}</td><td>{last ? showDay(last) : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
