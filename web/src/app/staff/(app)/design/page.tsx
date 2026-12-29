import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can } from "@/lib/staff/shared";
import { deleteImage } from "@/lib/staff/ops-actions";
import { showDay } from "@/lib/staff/format";
import { ConfirmButton } from "@/components/staff/ConfirmButton";
import { ImageUpload } from "@/components/staff/ImageUpload";

/** Design Board: inspiration photos the team pins, not tied to any order. */
export default async function DesignBoard() {
  await requireStaff(can.design);
  const pins = await db.staffImage.findMany({ where: { lineId: null }, orderBy: { createdAt: "desc" }, take: 120, select: { id: true, title: true, createdBy: true, createdAt: true } });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-brand-dark">Design board</h1>
        <ImageUpload withTitle label="Pin photos" />
      </div>
      {!pins.length && <p className="py-10 text-center text-sm text-faint">Nothing pinned yet. Add designs, fabrics and ideas your team can look at.</p>}
      <div className="columns-2 gap-3 md:columns-3 lg:columns-4">
        {pins.map((p) => (
          <figure key={p.id} className="mb-3 break-inside-avoid overflow-hidden rounded-xl border border-line bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/staff/img/${p.id}`} alt={p.title ?? "Design"} loading="lazy" className="w-full" />
            <figcaption className="flex items-start justify-between gap-2 p-2 text-xs">
              <span><b className="block text-ink">{p.title ?? "Untitled"}</b><span className="text-faint">{p.createdBy} · {showDay(p.createdAt)}</span></span>
              <form action={deleteImage}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value="/staff/design" /><ConfirmButton ask="Delete this photo? This cannot be undone.">Delete</ConfirmButton></form>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
