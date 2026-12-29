import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can, LINE_STATUS, MEASURE_HINTS, measureLabel, PAY_MODES, parseList, parseMap, type LineStatus } from "@/lib/staff/shared";
import { addPayment, fixMyLine } from "@/lib/staff/order-actions";
import { balances } from "@/lib/staff/data";
import { rupees, showDay, showTime } from "@/lib/staff/format";
import { Card, Field, inputCls, SubmitButton } from "@/components/admin/ui";
import { MeasureNotes, Notice, Pill, STATUS_TONE } from "@/components/staff/ui";
import { ImageUpload } from "@/components/staff/ImageUpload";
import { ClearDraft } from "@/components/staff/DraftBits";

/** An order as field staff see it: only their own, with just what is needed at the customer's home. */
export default async function MyOrder({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string; saved?: string; error?: string }> }) {
  const me = await requireStaff(can.takeOrders);
  const { id } = await params;
  if (can.orders(me.role)) redirect(`/staff/orders/${id}`);
  const sp = await searchParams;
  const o = await db.staffOrder.findFirst({
    where: { id, takenById: me.id },
    include: {
      client: { select: { name: true, phone: true, address: true } },
      lines: { orderBy: { createdAt: "asc" }, include: { productType: { select: { measurements: true } }, images: { select: { id: true, title: true }, orderBy: { createdAt: "asc" } } } },
      payments: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!o) notFound();
  const b = (await balances([o.id])).get(o.id) ?? { total: 0, paid: 0, due: 0 };
  const live = o.lines.filter((l) => l.status !== "cancelled");
  const summary = encodeURIComponent(
    `Hello ${o.client.name}, thank you for your order with Call My Tailor.\nOrder #${o.number}\n` +
      live.map((l) => `• ${l.name} × ${l.qty} - ${rupees(l.price * l.qty)} (delivery ${showDay(l.deliveryDate)})`).join("\n") +
      (o.discount > 0 ? `\nDiscount - ${rupees(o.discount)}` : "") +
      `\nTotal ${rupees(b.total)} · Paid ${rupees(b.paid)} · Balance ${rupees(b.due)}`,
  );
  return (
    <div className="max-w-3xl space-y-4">
      <ClearDraft staffId={me.id} refId={o.clientRef} />
      {sp.new && (
        <div role="status" className="rounded-xl border border-green-300 bg-green-50 p-4">
          <p className="text-lg font-bold text-green-800">Order #{o.number} is saved</p>
          <p className="mt-1 text-sm text-green-800">Before you leave: add photos of the cloth and design below, and send the customer their order on WhatsApp.</p>
        </div>
      )}
      <Notice error={sp.error} saved={sp.saved} errors={{ amount: "The payment can't be more than the balance.", measure: "A measurement was not a number. Use 40, 40.5 or 40 1/2.", started: "The workshop has already started on this product. Call the shop to change it." }} />
      <Card>
        <h1 className="text-xl font-bold text-brand-dark">Order #{o.number}</h1>
        <p className="mt-1 font-semibold">{o.client.name}</p>
        {o.client.address && <p className="text-sm text-muted">{o.client.address}</p>}
        <p className="text-xs text-faint">{showTime(o.createdAt)}</p>
        {o.notes && <p className="mt-2 whitespace-pre-line text-sm text-muted">{o.notes}</p>}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <a href={`tel:${o.client.phone}`} className="btn-outline">Call</a>
          <a href={`https://wa.me/91${o.client.phone}?text=${summary}`} target="_blank" rel="noreferrer" className="btn-brand !px-2">WhatsApp order</a>
        </div>
      </Card>

      {o.lines.map((l) => {
        const have = parseMap(l.measurements);
        const names = [...new Set([...parseList(l.productType?.measurements), ...Object.keys(have), ...Object.keys(parseMap(l.measureNotes))])];
        const meas = Object.entries(have);
        return (
          <Card key={l.id} className={l.status === "cancelled" ? "opacity-60" : ""}>
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-bold">{l.name}{l.qty > 1 ? ` × ${l.qty}` : ""} <span className="font-normal text-muted">· {rupees(l.price * l.qty)}</span></h2>
              <Pill tone={STATUS_TONE[l.status]}>{LINE_STATUS[l.status as LineStatus]}</Pill>
            </div>
            <p className="text-sm">Delivery <b>{showDay(l.deliveryDate)}</b>{l.trialDate && <> · Trial <b>{showDay(l.trialDate)}</b></>}</p>
            {l.description && <p className="text-sm text-muted">{l.description}</p>}
            {parseList(l.customizations).length > 0 && <p className="mt-1 text-sm text-muted">{parseList(l.customizations).join(" · ")}</p>}
            {l.notes && <p className="mt-1 whitespace-pre-line text-sm text-muted">{l.notes}</p>}
            {meas.length ? (
              <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
                {meas.map(([k, v]) => <div key={k} className="flex justify-between border-b border-line/60 py-0.5"><dt className="text-muted">{measureLabel(k)}</dt><dd className="font-bold">{v}</dd></div>)}
              </dl>
            ) : <p className="mt-2 text-sm font-semibold text-amber-700">No measurements yet.</p>}
            <MeasureNotes notes={parseMap(l.measureNotes)} />
            {l.status === "new" && (
              <details className="mt-2">
                <summary className="cursor-pointer py-1 text-sm font-semibold text-brand">Correct measurements or notes</summary>
                <form action={fixMyLine} className="mt-2 grid grid-cols-2 gap-3">
                  <input type="hidden" name="lineId" value={l.id} />
                  {names.map((k) => <Field key={k} label={`${measureLabel(k)} (${l.unit})`} hint={MEASURE_HINTS[k]}><><input name={`m_${k}`} inputMode="decimal" defaultValue={have[k]} className={inputCls} /><input name={`n_${k}`} maxLength={120} defaultValue={parseMap(l.measureNotes)[k]} placeholder="Note" aria-label={`Note for ${measureLabel(k)}`} className={`${inputCls} mt-1 !border-amber-300 !bg-amber-50`} /></></Field>)}
                  <Field label="Notes for the tailor" className="col-span-2"><textarea name="notes" rows={2} defaultValue={l.notes ?? ""} className={inputCls} /></Field>
                  <div><SubmitButton>Save</SubmitButton></div>
                </form>
              </details>
            )}
            <div className="mt-3 border-t border-line pt-3">
              <p className="mb-2 text-sm font-bold">Photos</p>
              {l.images.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-2">
                  {l.images.map((im) => (
                    <a key={im.id} href={`/staff/img/${im.id}`} target="_blank" rel="noreferrer" className="text-center text-[11px] font-semibold text-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/staff/img/${im.id}`} alt={im.title || "Reference"} className="h-20 w-20 rounded-lg border border-line object-cover" />{im.title || "Reference"}
                    </a>
                  ))}
                </div>
              )}
              <ImageUpload lineId={l.id} label="From gallery" />
            </div>
          </Card>
        );
      })}

      <Card>
        <h2 className="font-bold">Payment</h2>
        <div className="mt-2 grid grid-cols-3 gap-2 text-center">
          {([["Total", b.total, ""], ["Paid", b.paid, "text-green-700"], ["Balance", b.due, b.due ? "text-brand" : ""]] as const).map(([k, v, c]) => <p key={k} className="rounded-lg bg-soft p-2 text-xs text-faint">{k}<b className={`block text-base text-ink ${c}`}>{rupees(v)}</b></p>)}
        </div>
        {o.payments.length > 0 && <ul className="mt-2 text-sm text-muted">{o.payments.map((p) => <li key={p.id}>{rupees(p.amount)} · {PAY_MODES[p.mode as keyof typeof PAY_MODES] ?? p.mode} · {showTime(p.createdAt)}</li>)}</ul>}
        {b.due > 0 && (
          <form action={addPayment} className="mt-3 grid grid-cols-2 items-end gap-2">
            <input type="hidden" name="orderId" value={o.id} />
            <Field label="Amount received (₹)"><input name="amount" type="number" inputMode="numeric" min={1} max={b.due} required className={inputCls} /></Field>
            <Field label="Paid by"><select name="mode" className={inputCls}>{Object.entries(PAY_MODES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            <SubmitButton className="btn-brand col-span-2">Save payment</SubmitButton>
          </form>
        )}
      </Card>
      <Link href="/staff/orders/new" className="btn-outline w-full">+ Take another order</Link>
    </div>
  );
}
