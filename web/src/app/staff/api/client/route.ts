import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getStaff } from "@/lib/staff/auth";
import { can, normPhone, parseMap } from "@/lib/staff/shared";

/** Looks a client up by phone so the order form can pre-fill the name, address and saved measurements. */
export async function GET(req: Request) {
  const me = await getStaff();
  if (!me || !can.takeOrders(me.role)) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  const phone = normPhone(new URL(req.url).searchParams.get("phone") ?? "");
  if (!phone) return NextResponse.json({ found: false });
  const c = await db.client.findUnique({ where: { phone }, select: { name: true, address: true, profile: true, _count: { select: { orders: true } } } });
  if (!c) return NextResponse.json({ found: false });
  const { _on, ...profile } = parseMap(c.profile);
  return NextResponse.json({ found: true, name: c.name, address: c.address ?? "", orders: c._count.orders, profile, profileOn: _on ?? null });
}
