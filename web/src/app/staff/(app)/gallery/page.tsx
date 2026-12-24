import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can } from "@/lib/staff/shared";
import { showDay } from "@/lib/staff/format";

/** Gallery: every reference photo attached to an order, newest first. */
export default async function Gallery() {
  await requireStaff(can.design);
  const imgs = await db.staffImage.findMany({
    where: { lineId: { not: null } },
    orderBy: { createdAt: "desc" },
    take: 120,
    select: { id: true, createdAt: true, line: { select: { name: true, orderId: true, order: { select: { number: true, client: { select: { name: true } } } } } } },
  });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-brand-dark">Gallery</h1>
      {!imgs.length && <p className="py-10 text-center text-sm text-faint">No reference photos yet. Add them from an order page.</p>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-5">
        {imgs.map((i) => (
          <Link key={i.id} href={`/staff/orders/${i.line!.orderId}`} className="overflow-hidden rounded-xl border border-line bg-white hover:border-brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/staff/img/${i.id}`} alt={i.line!.name} loading="lazy" className="aspect-square w-full object-cover" />
            <p className="p-2 text-xs"><b className="block text-ink">#{i.line!.order.number} · {i.line!.name}</b><span className="text-faint">{i.line!.order.client.name} · {showDay(i.createdAt)}</span></p>
          </Link>
        ))}
      </div>
    </div>
  );
}
