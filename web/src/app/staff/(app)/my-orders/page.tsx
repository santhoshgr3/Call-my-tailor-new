import Link from "next/link";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/staff/auth";
import { can } from "@/lib/staff/shared";
import { MyOrderList, myOrders } from "@/components/staff/MyOrderList";
import { DraftNotice } from "@/components/staff/DraftBits";
import { inputCls } from "@/components/admin/ui";

export default async function MyOrders({ searchParams }: { searchParams: Promise<{ q?: string; n?: string }> }) {
  const me = await requireStaff(can.takeOrders);
  if (can.orders(me.role)) redirect("/staff/orders"); // the office has the full list
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 60);
  const n = Math.min(500, Math.max(30, Number(sp.n) || 30));
  const list = await myOrders(me.id, n + 1, q);
  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold text-brand-dark">My orders</h1>
      <DraftNotice staffId={me.id} />
      <form className="flex gap-2">
        <input name="q" defaultValue={q} placeholder="Name, mobile or order number" className={inputCls} />
        <button className="btn-outline">Search</button>
      </form>
      <MyOrderList orders={list.slice(0, n)} empty={q ? "Nothing found." : "Orders you take will appear here."} />
      {list.length > n && <Link href={`/staff/my-orders?n=${n + 30}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className="btn-outline w-full">Show more</Link>}
    </div>
  );
}
