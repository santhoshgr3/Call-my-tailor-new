import { db } from "@/lib/db";
import { getStaff } from "@/lib/staff/auth";
import { can } from "@/lib/staff/shared";
import { orderScope } from "@/lib/staff/access";

/** Staff-only image. Others may only see photos of products they have a work step on, or orders they took. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await getStaff();
  if (!me) return new Response("Not found", { status: 404 });
  const { id } = await params;
  const img = await db.staffImage.findUnique({ where: { id } });
  if (!img) return new Response("Not found", { status: 404 });
  if (!can.design(me.role)) {
    const ok = img.lineId && (await db.orderLine.count({ where: { id: img.lineId, OR: [{ tasks: { some: { assignedToId: me.id } } }, { order: orderScope(me) }] } }));
    if (!ok) return new Response("Not found", { status: 404 });
  }
  return new Response(new Uint8Array(img.data), {
    headers: {
      "content-type": img.mimeType,
      "cache-control": "private, max-age=3600",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
    },
  });
}
