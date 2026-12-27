import "server-only";
import { db } from "@/lib/db";

/** "2 × Blouse, 1 × Kurta" for visits that came from a website booking. */
export async function bookingItems(bookingIds: (string | null)[]) {
  const ids = bookingIds.filter(Boolean) as string[];
  const rows = ids.length ? await db.bookingItem.findMany({ where: { bookingId: { in: ids } }, select: { bookingId: true, title: true, qty: true } }) : [];
  const m = new Map<string, string>();
  for (const r of rows) m.set(r.bookingId, [m.get(r.bookingId), `${r.qty} × ${r.title}`].filter(Boolean).join(", "));
  return m;
}

/** Website bookings that nobody has been sent to yet and that have no order. */
export async function bookingsWaiting() {
  const [bookings, visits, orders] = await Promise.all([
    db.homeVisitBooking.findMany({ where: { status: { in: ["new", "confirmed"] } }, orderBy: { createdAt: "desc" }, take: 100, include: { items: { select: { title: true, qty: true } } } }),
    db.appointment.findMany({ where: { bookingId: { not: null } }, select: { bookingId: true } }),
    db.staffOrder.findMany({ where: { sourceRef: { startsWith: "home_visit:" } }, select: { sourceRef: true } }),
  ]);
  const taken = new Set([...visits.map((v) => v.bookingId), ...orders.map((o) => o.sourceRef!.slice("home_visit:".length))]);
  return bookings.filter((b) => !taken.has(b.id));
}
