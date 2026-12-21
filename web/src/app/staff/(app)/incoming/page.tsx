import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { addToJobs } from "@/lib/staff/actions";
import { can } from "@/lib/staff/shared";
import { rupees, showTime } from "@/lib/staff/format";
import { Card, SubmitButton } from "@/components/admin/ui";

/** Recent website orders and home-visit bookings, ready to be turned into jobs. */
export default async function Incoming() {
  await requireStaff(can.seeIncoming);
  const [orders, visits] = await Promise.all([
    db.order.findMany({ where: { status: { notIn: ["cancelled", "delivered"] } }, orderBy: { createdAt: "desc" }, take: 40, include: { items: true } }),
    db.homeVisitBooking.findMany({ where: { status: { notIn: ["cancelled", "delivered"] } }, orderBy: { createdAt: "desc" }, take: 40, include: { items: true } }),
  ]);
  const jobs = await db.workOrder.findMany({ where: { sourceRef: { not: null } }, select: { id: true, number: true, sourceRef: true } });
  const jobFor = new Map(jobs.map((j) => [j.sourceRef, j]));

  const card = (kind: string, id: string, title: string, lines: string, meta: string) => {
    const job = jobFor.get(`${kind}:${id}`);
    return (
      <Card key={id}>
        <b className="text-ink">{title}</b>
        <p className="mt-1 whitespace-pre-line text-[13px] text-muted">{lines}</p>
        <p className="mt-1 text-xs text-faint">{meta}</p>
        {job ? (
          <Link href={`/staff/orders/${job.id}`} className="mt-2 inline-block text-sm font-semibold text-brand">
            In job list as #{job.number} →
          </Link>
        ) : (
          <form action={addToJobs} className="mt-2">
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="id" value={id} />
            <SubmitButton className="btn-outline !py-1.5 !text-[11px]">Add to jobs</SubmitButton>
          </form>
        )}
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <h1 className="text-lg font-bold text-brand-dark">Website orders</h1>
        {!orders.length && <p className="text-sm text-faint">None waiting.</p>}
        {orders.map((o) =>
          card("website", o.id, `${o.orderNumber} · ${o.phone}`, o.items.map((i) => `${i.qty} × ${i.name}`).join("\n"), `${rupees(o.total)} · ${o.paymentStatus} · ${showTime(o.createdAt)}`),
        )}
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-bold text-brand-dark">Home visit bookings</h2>
        {!visits.length && <p className="text-sm text-faint">None waiting.</p>}
        {visits.map((v) =>
          card("home_visit", v.id, `${v.name} · ${v.phone}`, v.items.map((i) => `${i.qty} × ${i.title}`).join("\n") || "Home visit", `${v.preferredDate ?? ""} ${v.preferredTime ?? ""} · booked ${showTime(v.createdAt)}`),
        )}
      </section>
    </div>
  );
}
