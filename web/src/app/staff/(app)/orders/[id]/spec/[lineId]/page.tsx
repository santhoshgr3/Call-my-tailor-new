import { Fragment } from "react";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can, FITS, measureLabel, parseList, parseMap } from "@/lib/staff/shared";
import { orderScope } from "@/lib/staff/access";
import { showDay } from "@/lib/staff/format";
import { MeasureNotes } from "@/components/staff/ui";
import { PrintButton } from "@/components/staff/PrintButton";

/** The sheet a tailor works from. Office staff can open any; employees only for products they have a task on. */
export default async function Spec({ params }: { params: Promise<{ id: string; lineId: string }> }) {
  const me = await requireStaff();
  const { id, lineId } = await params;
  const l = await db.orderLine.findFirst({
    where: { id: lineId, orderId: id, ...(can.orders(me.role) ? {} : { OR: [{ tasks: { some: { assignedToId: me.id } } }, { order: orderScope(me) }] }) },
    include: { images: { select: { id: true, title: true } }, order: { include: { client: true } }, tasks: { orderBy: { seq: "asc" }, include: { assignedTo: { select: { name: true } } } } },
  });
  if (!l) notFound();
  const meas = Object.entries(parseMap(l.measurements));
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex justify-end print:hidden"><PrintButton label="Print spec sheet" /></div>
      <div className="rounded-lg border border-line bg-white p-6 text-sm print:border-0 print:p-0">
        <h1 className="mb-4 text-lg font-bold">Spec sheet</h1>
        <div className="grid grid-cols-2 gap-2 rounded-lg border border-line p-4">
          <p><b>Order:</b> {l.order.number}</p>
          <p><b>Product:</b> {l.name}{l.description ? ` – ${l.description}` : ""}{l.qty > 1 ? ` × ${l.qty}` : ""}</p>
          <p><b>Client:</b> {l.order.client.name}</p>
          <p><b>Delivery:</b> {showDay(l.deliveryDate)}</p>
          {l.trialDate && <p><b>First trial:</b> {showDay(l.trialDate)}</p>}
          <p className="col-span-2">
            {l.rush && <b className="mr-3 text-red-600">RUSH</b>}{l.isAlteration && <b className="mr-3 text-amber-600">ALTERATION</b>}{l.hold && <b className="text-slate-600">ON HOLD</b>}
          </p>
        </div>
        <h2 className="mb-2 mt-5 font-bold">
          Measurements <span className="font-normal text-muted">in {l.unit === "cm" ? "centimetres" : "inches"}{l.fit ? ` · ${FITS[l.fit as keyof typeof FITS] ?? l.fit} fit` : ""}</span>
        </h2>
        {meas.length ? (
          <table className="w-full border border-line text-base">
            <tbody>
              {Array.from({ length: Math.ceil(meas.length / 2) }, (_, i) => (
                <tr key={i} className="border-b border-line">
                  {[meas[i * 2], meas[i * 2 + 1]].map((m, j) =>
                    m ? (
                      <Fragment key={j}><td className="w-1/4 p-2 text-muted">{measureLabel(m[0])}</td><td className="w-1/4 border-r border-line p-2 text-right text-lg font-bold">{m[1]}</td></Fragment>
                    ) : (
                      <td key={j} colSpan={2} />
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="font-semibold text-red-600">No measurements recorded — do not cut.</p>}
        <MeasureNotes notes={parseMap(l.measureNotes)} />
        {l.measuredBy && <p className="mt-1 text-xs text-muted">Taken by {l.measuredBy}{l.measuredOn ? ` on ${showDay(l.measuredOn)}` : ""}</p>}
        {l.bodyNotes && <p className="mt-3 rounded border border-amber-300 bg-amber-50 p-2"><b>Body notes:</b> {l.bodyNotes}</p>}
        {parseList(l.customizations).length > 0 && (<><h2 className="mb-1 mt-5 font-bold">Customizations</h2><ul className="list-disc pl-5">{parseList(l.customizations).map((c, i) => <li key={i}>{c}</li>)}</ul></>)}
        {l.sampleGiven && <p className="mt-3 rounded border border-sky-300 bg-sky-50 p-2 font-semibold">Customer has given a sample garment: copy its fit.</p>}
        {l.notes && (<><h2 className="mb-1 mt-5 font-bold">Special instructions</h2><p className="whitespace-pre-line">{l.notes}</p></>)}
        {l.images.length > 0 && (<><h2 className="mb-2 mt-5 font-bold">Photos</h2><div className="flex flex-wrap gap-3">{l.images.map((im) => <figure key={im.id}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={`/staff/img/${im.id}`} alt={im.title || "Reference"} className="h-40 rounded border border-line object-cover" /><figcaption className="text-center text-xs text-muted">{im.title || "Reference"}</figcaption></figure>)}</div></>)}
        {l.tasks.length > 0 && (<><h2 className="mb-1 mt-5 font-bold">Steps</h2><ol className="list-decimal pl-5">{l.tasks.map((t) => <li key={t.id}>{t.name} — {t.assignedTo?.name ?? "unassigned"}{t.status === "done" ? " ✓" : ""}</li>)}</ol></>)}
      </div>
    </div>
  );
}
