import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getStaff } from "@/lib/staff/auth";
import { can } from "@/lib/staff/shared";
import { orderScope } from "@/lib/staff/access";

const MAX = 3_500_000; // stays under the host's request-body limit

function sniff(b: Uint8Array): string | null {
  if (b[0] === 0xff && b[1] === 0xd8) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45) return "image/webp";
  return null;
}

/** Upload a reference photo (lineId) or a Design Board pin. Field staff: only for orders they took. */
export async function POST(req: Request) {
  const me = await getStaff();
  if (!me || !can.takeOrders(me.role)) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  const fd = await req.formData().catch(() => null);
  const file = fd?.get("file");
  if (!fd || !(file instanceof File) || file.size === 0 || file.size > MAX) return NextResponse.json({ error: "Choose a photo under 3 MB" }, { status: 400 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = sniff(bytes);
  if (!mime) return NextResponse.json({ error: "Only JPG, PNG or WebP photos" }, { status: 400 });
  const lineId = String(fd.get("lineId") ?? "").slice(0, 40);
  if (!lineId && !can.design(me.role)) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  if (lineId && !(await db.orderLine.findFirst({ where: { id: lineId, order: orderScope(me) }, select: { id: true } }))) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  if (lineId) {
    const n = await db.staffImage.count({ where: { lineId } });
    if (n >= 12) return NextResponse.json({ error: "Up to 12 photos per product" }, { status: 400 });
  }
  const img = await db.staffImage.create({
    data: {
      lineId: lineId || null,
      title: String(fd.get("title") ?? "").trim().slice(0, 100) || null,
      caption: String(fd.get("caption") ?? "").trim().slice(0, 300) || null,
      filename: file.name.replace(/[^\w.\- ]/g, "").slice(0, 80) || "photo",
      mimeType: mime,
      size: bytes.length,
      data: bytes,
      createdBy: me.name,
    },
    select: { id: true },
  });
  if (lineId) await db.orderLine.update({ where: { id: lineId }, data: { hasReference: true } });
  return NextResponse.json({ id: img.id });
}
