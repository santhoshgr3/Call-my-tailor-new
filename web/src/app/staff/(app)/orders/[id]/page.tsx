import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can, ACTIVE_LINE, LINE_STATUS, PAY_MODES, FITS, MEASURE_HINTS, measureLabel, parseList, parseMap, type LineStatus } from "@/lib/staff/shared";
import { addLine, addPayment, addSourcing, assignTask, autoAssign, linkProduct, outsourceTask, setDiscount, setLine, setSourcing, taskAction, updateLine } from "@/lib/staff/order-actions";
import { deleteImage } from "@/lib/staff/ops-actions";
import { ConfirmButton } from "@/components/staff/ConfirmButton";
import { getWorkers, whoCan } from "@/lib/staff/roles";
import { ClearDraft } from "@/components/staff/DraftBits";
import { ImageUpload } from "@/components/staff/ImageUpload";
import { balances } from "@/lib/staff/data";
import { rupees, isoDay, showDay, showTime, daysLeft } from "@/lib/staff/format";
import { Card, Field, inputCls, SubmitButton } from "@/components/admin/ui";
import { Given, MeasureNotes, Pill, STATUS_TONE, Notice } from "@/components/staff/ui";

const TASK_TONE: Record<string, string> = {
  pending: "bg-slate-100 text-slate-600",
  assigned: "bg-violet-100 text-violet-700",
  in_progress: "bg-blue-100 text-blue-700",
  done: "bg-green-100 text-green-700",
};
const TASK_LABEL: Record<string, string> = { pending: "Not assigned", assigned: "Assigned", in_progress: "In progress", done: "Done" };

export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string; new?: string; given?: string }> }) {
  const me = await requireStaff(can.orders);
  const { id } = await params;
  const sp = await searchParams;
  const [o, vendors, staff, types, bal] = await Promise.all([db.staffOrder.findUnique({
    where: { id },
    include: {
      client: true,
      lines: { orderBy: { createdAt: "asc" }, include: { productType: { select: { measurements: true } }, images: { select: { id: true, title: true }, orderBy: { createdAt: "asc" } }, sourcing: { orderBy: { createdAt: "asc" }, include: { vendor: { select: { name: true } } } }, tasks: { orderBy: { seq: "asc" }, include: { assignedTo: { select: { name: true } }, vendor: { select: { name: true } } } } } },
      payments: { orderBy: { createdAt: "desc" } },
      logs: { orderBy: { createdAt: "desc" }, take: 60 },
    },
  }),
    db.vendor.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    getWorkers(),
    db.productType.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true, price: true } }),
    balances([id]),
  ]);
  if (!o) notFound();
  const b = bal.get(o.id) ?? { total: 0, paid: 0, due: 0 };
  const back = `/staff/orders/${o.id}`;

  const share = encodeURIComponent(
    `Hello ${o.client.name}, your order #${o.number} at Call My Tailor:\n` +
      o.lines.filter((l) => l.status !== "cancelled").map((l) => `• ${l.name} × ${l.qty} — ${rupees(l.price * l.qty)}`).join("\n") +
      (o.discount > 0 ? `\nDiscount - ${rupees(o.discount)}` : "") +
      `\nTotal ${rupees(b.total)} · Paid ${rupees(b.paid)} · Balance ${rupees(b.due)}`,
  );

  const wa = (msg: string) => `https://wa.me/91${o.client.phone}?text=${encodeURIComponent(msg)}`;
  const first = o.lines.find((l) => l.status !== "cancelled");
  const hi = `Hello ${o.client.name}, `;
  const messages: [string, string][] = [
    ["Trial reminder", `${hi}this is Call My Tailor. Your fitting for order #${o.number}${first?.trialDate ? ` is on ${showDay(first.trialDate)}` : " is due"}. Please visit us or reply to fix a time.`],
    ["Ready for delivery", `${hi}your order #${o.number} is ready. ${b.due > 0 ? `Balance to pay: ${rupees(b.due)}. ` : ""}Please collect it or reply to arrange delivery. Thank you!`],
    ...(b.due > 0 ? ([["Payment reminder", `${hi}a gentle reminder: ${rupees(b.due)} is pending for order #${o.number}. You can pay by UPI/cash at the shop. Thank you!`]] as [string, string][]) : []),
  ];

  const Act = ({ lineId, act, label, tone = "btn-outline", ask }: { lineId: string; act: string; label: string; tone?: string; ask?: string }) => (
    <form action={setLine}>
      <input type="hidden" name="lineId" value={lineId} />
      <input type="hidden" name="act" value={act} />
      {ask ? <ConfirmButton ask={ask} className={`${tone} !px-2.5 !py-1 !text-[11px]`}>{label}</ConfirmButton> : <SubmitButton className={`${tone} !px-2.5 !py-1 !text-[11px]`}>{label}</SubmitButton>}
    </form>
  );

  return (
    <div className="space-y-4">
      <ClearDraft staffId={me.id} refId={o.clientRef} />
      {sp.new && <p role="status" className="rounded-xl border border-green-300 bg-green-50 p-4 font-semibold text-green-800">Order #{o.number} is saved. Add photos below, and send the customer their order summary.</p>}
      <Notice error={sp.error} saved={sp.saved} errors={{ wait: "The previous step has to be finished first.", item: "Choose a product, or type a name and a price.", noworker: "Nobody's work role covers these steps yet. Choose work roles under Employees, then try again.", nothing: "Every step already has someone, or the item is on hold.", discount: "That discount isn't possible: it can't be more than the bill, or leave less than what is already paid.", amount: "The payment can't be more than the balance.", measure: "A measurement was not a number (use 40, 40.5 or 40 1/2)." }} />
      <Given value={sp.given} />
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-brand-dark">Order #{o.number}</h1>
            <p className="mt-1 text-sm"><b>{o.client.name}</b> · <a href={`tel:${o.client.phone}`} className="text-brand">{o.client.phone}</a></p>
            {o.client.address && <p className="text-sm text-muted">{o.client.address}</p>}
            <p className="mt-1 text-xs text-faint">{o.source}{o.reference ? ` · Ref: ${o.reference}` : ""} · Taken by {o.createdBy} · {showTime(o.createdAt)}</p>
            {o.notes && <p className="mt-2 whitespace-pre-line text-sm text-muted">{o.notes}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`${back}/invoice`} className="btn-outline !py-1.5 !text-[11px]">Invoice</Link>
            <a href={`https://wa.me/91${o.client.phone}?text=${share}`} target="_blank" rel="noreferrer" className="btn-outline !py-1.5 !text-[11px]">Send order summary</a>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 border-t border-line pt-3">
            <span className="text-xs font-bold uppercase text-faint">WhatsApp the customer</span>
            {messages.map(([label, msg]) => <a key={label} href={wa(msg)} target="_blank" rel="noreferrer" className="rounded-full border border-green-600 px-3 py-1 text-xs font-semibold text-green-700 hover:bg-green-50">{label}</a>)}
          </div>
        </div>
      </Card>

      {o.lines.map((l) => {
        const d = ACTIVE_LINE.includes(l.status) ? daysLeft(l.deliveryDate) : null;
        const meas = Object.entries(parseMap(l.measurements));
        const done = l.tasks.filter((t) => t.status === "done").length;
        return (
          <Card key={l.id} className={l.status === "cancelled" ? "opacity-60" : ""}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-bold">{l.name}{l.qty > 1 ? ` × ${l.qty}` : ""} <span className="font-normal text-muted">· {rupees(l.price)} each</span></h2>
                {l.description && <p className="text-sm text-muted">{l.description}</p>}
                <p className="mt-1 text-sm">Delivery: <b>{showDay(l.deliveryDate)}</b> {d && <Pill tone={d.tone}>{d.label}</Pill>}{l.trialDate && <span className="ml-3">First trial: <b>{showDay(l.trialDate)}</b></span>}</p>
              </div>
              <div className="flex flex-wrap gap-1">
                <Pill tone={STATUS_TONE[l.status]}>{LINE_STATUS[l.status as LineStatus]}</Pill>
                {l.rush && <Pill tone="bg-red-100 text-red-700">Rush</Pill>}
                {l.hold && <Pill tone="bg-slate-200 text-slate-700">Hold</Pill>}
                {l.isAlteration && <Pill tone="bg-amber-100 text-amber-700">Alteration</Pill>}
                {l.hasReference && <Pill>Reference garment</Pill>}
                {l.sourcingRequired && <Pill>Sourcing</Pill>}
                {l.sampleGiven && <Pill tone="bg-sky-100 text-sky-700">Sample given</Pill>}
              </div>
            </div>

            {parseList(l.customizations).length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {parseList(l.customizations).map((c, ci) => {
                  const k = c.indexOf(": ");
                  return k > 0
                    ? <span key={ci} className="rounded-full border border-line bg-soft px-3 py-1 text-xs"><span className="text-muted">{c.slice(0, k)}:</span> <b>{c.slice(k + 2)}</b></span>
                    : <span key={ci} className="rounded-full border border-line bg-soft px-3 py-1 text-xs font-semibold">{c}</span>;
                })}
              </div>
            )}
            {l.notes && <p className="mt-1 whitespace-pre-line text-sm"><b>Instructions:</b> {l.notes}</p>}
            {l.videoLink && <p className="mt-1 text-sm"><b>Video:</b> <a href={l.videoLink} target="_blank" rel="noreferrer" className="break-all text-brand underline">{l.videoLink}</a></p>}
            {meas.length > 0 ? (
              <div className="mt-3 rounded-xl border border-line bg-soft/50 p-3">
                <p className="mb-2 text-xs font-bold uppercase text-faint">
                  Measurements in {l.unit === "cm" ? "cm" : "inches"}{l.fit ? ` · ${FITS[l.fit as keyof typeof FITS] ?? l.fit} fit` : ""}
                  {l.measuredBy ? ` · taken by ${l.measuredBy}${l.measuredOn ? ` on ${showDay(l.measuredOn)}` : ""}` : ""}
                </p>
                <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3 lg:grid-cols-4">
                  {meas.map(([k, v]) => <div key={k} className="flex justify-between border-b border-line/60 py-0.5"><dt className="text-muted">{measureLabel(k)}</dt><dd className="font-bold">{v}</dd></div>)}
                </dl>
                {l.bodyNotes && <p className="mt-2 text-sm"><b>Body notes:</b> {l.bodyNotes}</p>}
              </div>
            ) : <p className="mt-2 text-sm font-semibold text-amber-700">No measurements recorded yet — add them under Edit details.</p>}

            <MeasureNotes notes={parseMap(l.measureNotes)} />
            {!l.productType && ["new", "current"].includes(l.status) && types.length > 0 && (
              <form action={linkProduct} className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm">
                <input type="hidden" name="lineId" value={l.id} />
                <span className="font-semibold text-amber-900">Which product is this? It adds the measurements{l.tasks.length ? "" : " and work steps"}.</span>
                <select name="productTypeId" required aria-label={`Product for ${l.name}`} className="rounded border border-line bg-white px-2 py-1.5 text-sm"><option value="">Choose…</option>{types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
                <SubmitButton className="btn-brand !px-3 !py-1.5 !text-[11px]">Set up</SubmitButton>
              </form>
            )}
            {l.tasks.length > 0 && (
              <div className="mt-3">
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase text-faint">Work steps ({done}/{l.tasks.length} done)</p>
                  {["new", "current"].includes(l.status) && l.tasks.some((t) => t.status === "pending") && <form action={autoAssign}><input type="hidden" name="lineId" value={l.id} /><input type="hidden" name="back" value={back} /><SubmitButton className="text-xs font-bold text-brand">Assign automatically</SubmitButton></form>}
                </div>
                <ul className="divide-y divide-line border-y border-line text-sm">
                  {l.tasks.map((t, i) => {
                    const waiting = l.tasks.slice(0, i).some((x) => x.status !== "done");
                    return (
                      <li key={t.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5">
                        <span className="flex w-full items-center justify-between gap-2 sm:w-52"><b>{t.seq}. {t.name}</b><Pill tone={TASK_TONE[t.status]}>{TASK_LABEL[t.status]}</Pill></span>
                        {t.status === "done" ? <span className="flex-1 text-muted">{t.assignedTo?.name ?? t.vendor?.name}</span> : (
                          <div className="min-w-0 flex-1">
                            {t.vendor && <p className="mb-1 text-xs font-semibold text-violet-700">Outsourced to {t.vendor.name}{t.dueOn ? ` · back by ${showDay(t.dueOn)}` : ""}</p>}
                            <form action={assignTask} className="flex gap-1.5">
                              <input type="hidden" name="taskId" value={t.id} />
                              <input type="hidden" name="back" value={back} />
                              <select name="staffId" defaultValue={t.assignedToId ?? ""} aria-label={`Who does ${t.name}`} className="min-w-0 flex-1 rounded border border-line bg-white px-2 py-1.5 text-sm sm:max-w-44">
                                <option value="">Unassigned</option>
                                {whoCan(staff, t.name).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                              </select>
                              <SubmitButton className="btn-outline !px-3 !py-1 !text-[11px]">Set</SubmitButton>
                            </form>
                            {vendors.length > 0 && (
                              <details className="mt-1">
                                <summary className="cursor-pointer text-xs text-faint">Send to an outside workshop</summary>
                                <form action={outsourceTask} className="mt-1 flex flex-wrap gap-1.5">
                                  <input type="hidden" name="taskId" value={t.id} />
                                  <input type="hidden" name="back" value={back} />
                                  <select name="vendorId" defaultValue={t.vendorId ?? ""} aria-label="Outside workshop" className="min-w-0 rounded border border-line bg-white px-2 py-1.5 text-sm"><option value="">Nobody</option>{vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select>
                                  <input type="date" name="dueOn" defaultValue={isoDay(t.dueOn)} className="rounded border border-line px-2 py-1.5 text-sm" aria-label="Back by" />
                                  <SubmitButton className="btn-outline !px-3 !py-1 !text-[11px]">Send</SubmitButton>
                                </form>
                              </details>
                            )}
                          </div>
                        )}
                        <form action={taskAction} className="ml-auto flex gap-1.5">
                          <input type="hidden" name="taskId" value={t.id} />
                          <input type="hidden" name="back" value={back} />
                          {t.status === "done" ? (
                            <button name="act" value="reopen" className="text-xs font-semibold text-faint hover:text-brand">Reopen step</button>
                          ) : waiting ? (
                            <span className="text-xs text-faint">Waiting for previous step</span>
                          ) : (
                            <>
                              {t.status !== "in_progress" && <button name="act" value="start" className="btn-outline !px-3 !py-1 !text-[11px]">Start</button>}
                              <button name="act" value="done" className="btn-brand !px-3 !py-1 !text-[11px]">Done</button>
                            </>
                          )}
                        </form>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Link href={`${back}/spec/${l.id}`} className="btn-outline !px-2.5 !py-1 !text-[11px]">Spec sheet</Link>
              <Act lineId={l.id} act="hold" label={l.hold ? "Remove hold" : "Hold"} />
              <Act lineId={l.id} act="rush" label={l.rush ? "Remove rush" : "Rush"} />
              <Act lineId={l.id} act="alteration" label={l.isAlteration ? "Not alteration" : "Alteration"} />
              {["new", "current"].includes(l.status) && <Act lineId={l.id} act="ready" label="Mark ready" />}
              {l.status === "ready" && <Act lineId={l.id} act="out" label="Out for delivery" />}
              {["ready", "out"].includes(l.status) && <Act lineId={l.id} act="delivered" label="Delivered" tone="btn-brand" />}
              {l.status !== "cancelled" && l.status !== "delivered" && <Act lineId={l.id} act="cancelled" label="Cancel item" ask={`Cancel ${l.name}? It comes off the bill. You can reopen it later.`} />}
              {["cancelled", "delivered"].includes(l.status) && <Act lineId={l.id} act="current" label="Reopen" />}
            </div>

            <div className="mt-3 border-t border-line pt-3">
              <p className="mb-1 text-xs font-bold uppercase text-faint">Photos (cloth, pattern, reference)</p>
              <div className="flex flex-wrap gap-2">
                {l.images.map((im) => (
                  <div key={im.id} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <a href={`/staff/img/${im.id}`} target="_blank" rel="noreferrer"><img src={`/staff/img/${im.id}`} alt={im.title || "Reference"} className="h-20 w-20 rounded-lg border border-line object-cover" /></a>
                    <span className="block text-center text-[10px] font-semibold text-muted">{im.title || "Reference"}</span>
                    <form action={deleteImage} className="absolute right-0.5 top-0.5"><input type="hidden" name="id" value={im.id} /><input type="hidden" name="back" value={back} /><ConfirmButton ask="Delete this photo? This cannot be undone." aria-label="Delete photo" className="rounded-full bg-white/90 px-1.5 text-xs font-bold text-brand">×</ConfirmButton></form>
                  </div>
                ))}
                <ImageUpload lineId={l.id} />
              </div>
            </div>

            <div className="mt-3 border-t border-line pt-3">
              <p className="mb-1 text-xs font-bold uppercase text-faint">Material to arrange (sourcing)</p>
              <ul className="space-y-1 text-sm">
                {l.sourcing.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-center gap-2"><span>{m.material}{m.vendor ? ` · ${m.vendor.name}` : ""}{m.dueOn ? ` · by ${showDay(m.dueOn)}` : ""}</span><Pill tone={m.status === "received" ? "bg-green-100 text-green-700" : m.status === "ordered" ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"}>{m.status}</Pill>
                    <form action={setSourcing} className="flex gap-1"><input type="hidden" name="id" value={m.id} /><input type="hidden" name="back" value={back} />{["ordered", "received"].filter((x) => x !== m.status).map((x) => <button key={x} name="status" value={x} className="text-xs font-semibold text-brand">Mark {x}</button>)}</form></li>
                ))}
              </ul>
              <form action={addSourcing} className="mt-1 flex flex-wrap gap-1">
                <input type="hidden" name="lineId" value={l.id} /><input type="hidden" name="back" value={back} />
                <input name="material" placeholder="e.g. 3 m navy wool" className="rounded border border-line px-2 py-1 text-xs" />
                <select name="vendorId" className="rounded border border-line px-1.5 py-1 text-xs"><option value="">Vendor</option>{vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select>
                <input type="date" name="dueOn" className="rounded border border-line px-1.5 py-1 text-xs" aria-label="Needed by" />
                <button className="btn-outline !px-2 !py-1 !text-[11px]">Add</button>
              </form>
            </div>

            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-semibold text-brand">Edit details &amp; measurements</summary>
              <form action={updateLine} className="mt-3 grid gap-3 sm:grid-cols-3">
                <input type="hidden" name="lineId" value={l.id} />
                <Field label="Description" className="sm:col-span-3"><input name="description" defaultValue={l.description ?? ""} className={inputCls} /></Field>
                <Field label="Price (₹)"><input name="price" type="number" min={0} defaultValue={l.price} className={inputCls} /></Field>
                <Field label="Quantity"><input name="qty" type="number" min={1} defaultValue={l.qty} className={inputCls} /></Field>
                <Field label="Delivery date"><input name="deliveryDate" type="date" defaultValue={isoDay(l.deliveryDate)} className={inputCls} /></Field>
                <Field label="First trial date"><input name="trialDate" type="date" defaultValue={isoDay(l.trialDate)} className={inputCls} /></Field>
                <Field label="Measuring unit"><select name="unit" defaultValue={l.unit} className={inputCls}><option value="in">Inches</option><option value="cm">Centimetres</option></select></Field>
                <Field label="Fit"><select name="fit" defaultValue={l.fit ?? ""} className={inputCls}><option value="">—</option>{Object.entries(FITS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
                <Field label="Body notes (posture, shoulders...)" className="sm:col-span-3"><input name="bodyNotes" defaultValue={l.bodyNotes ?? ""} className={inputCls} /></Field>
                <Field label="Customizations / style choices (one per line)" className="sm:col-span-3"><textarea name="customizations" rows={3} defaultValue={parseList(l.customizations).join("\n")} className={inputCls} /></Field>
                <Field label="Reference video link" className="sm:col-span-2"><input name="videoLink" type="url" defaultValue={l.videoLink ?? ""} className={inputCls} /></Field>
                <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" name="sampleGiven" defaultChecked={l.sampleGiven} className="h-4 w-4" /> Sample garment given</label>
                <Field label="Special instructions" className="sm:col-span-3"><textarea name="notes" rows={2} defaultValue={l.notes ?? ""} className={inputCls} /></Field>
                <p className="text-xs text-faint sm:col-span-3">If you switch the unit, retype the measurements in the new unit.</p>
                {[...new Set([...parseList(l.productType?.measurements), ...meas.map(([k]) => k), ...Object.keys(parseMap(l.measureNotes))])].map((k) => (
                  <Field key={k} label={measureLabel(k)} hint={MEASURE_HINTS[k]}><><input name={`m_${k}`} inputMode="decimal" defaultValue={parseMap(l.measurements)[k]} className={inputCls} /><input name={`n_${k}`} maxLength={120} defaultValue={parseMap(l.measureNotes)[k]} placeholder="Note" aria-label={`Note for ${measureLabel(k)}`} className={`${inputCls} mt-1 !border-amber-300 !bg-amber-50`} /></></Field>
                ))}
                <div className="sm:col-span-3"><SubmitButton>Save changes</SubmitButton></div>
              </form>
            </details>
          </Card>
        );
      })}

      <details key={o.lines.length} className="rounded-lg border border-dashed border-brand bg-white p-4">
        <summary className="cursor-pointer list-none text-sm font-bold text-brand">+ Add another item to this order</summary>
        <form action={addLine} className="mt-3 grid gap-3 sm:grid-cols-4">
          <input type="hidden" name="orderId" value={o.id} />
          <Field label="Product" className="sm:col-span-2"><select name="productTypeId" className={inputCls}><option value="">Other (type the name)</option>{types.map((t) => <option key={t.id} value={t.id}>{t.name}{t.price ? ` · ${rupees(t.price)}` : ""}</option>)}</select></Field>
          <Field label="Name" hint="Only if it is not in the list" className="sm:col-span-2"><input name="name" maxLength={100} className={inputCls} /></Field>
          <Field label="Quantity"><input name="qty" type="number" min={1} defaultValue={1} className={inputCls} /></Field>
          <Field label="Price each (₹)" hint="Empty = the product's price"><input name="price" type="number" min={0} inputMode="numeric" className={inputCls} /></Field>
          <Field label="Delivery date" hint="Empty = the product's usual days"><input name="deliveryDate" type="date" className={inputCls} /></Field>
          <div className="flex items-start sm:pt-5"><SubmitButton>Add item</SubmitButton></div>
        </form>
      </details>

      <Card>
        <h2 className="mb-2 font-bold">Payments</h2>
        <p className="text-sm">Total <b>{rupees(b.total)}</b> · Paid <b className="text-green-700">{rupees(b.paid)}</b> · Balance <b className={b.due ? "text-brand" : ""}>{rupees(b.due)}</b></p>
        {o.payments.length > 0 && (
          <ul className="mt-2 text-sm text-muted">
            {o.payments.map((p) => <li key={p.id}>{rupees(p.amount)} · {PAY_MODES[p.mode as keyof typeof PAY_MODES] ?? p.mode}{p.note ? ` · ${p.note}` : ""} · {showTime(p.createdAt)} · {p.createdBy}</li>)}
          </ul>
        )}
        <form action={setDiscount} className="mt-3 flex flex-wrap items-end gap-2">
          <input type="hidden" name="orderId" value={o.id} />
          <Field label="Discount on the whole bill (₹)"><input name="discount" type="number" min={0} defaultValue={o.discount} className={`${inputCls} w-44`} /></Field>
          <SubmitButton className="btn-outline !py-1.5 !text-[11px]">Set discount</SubmitButton>
        </form>
        {b.due > 0 && (
          <form action={addPayment} className="mt-3 grid gap-3 sm:grid-cols-4">
            <input type="hidden" name="orderId" value={o.id} />
            <Field label="Amount (₹)"><input name="amount" type="number" min={1} max={b.due} defaultValue={b.due} required className={inputCls} /></Field>
            <Field label="Paid by"><select name="mode" className={inputCls}>{Object.entries(PAY_MODES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            <Field label="Note"><input name="note" className={inputCls} /></Field>
            <div className="flex items-end"><SubmitButton>Record payment</SubmitButton></div>
          </form>
        )}
      </Card>

      <Card>
        <h2 className="mb-2 font-bold">History</h2>
        <ul className="space-y-1.5 text-sm">
          {o.logs.map((l) => (
            <li key={l.id}><span className="text-ink">{l.action}</span>{l.note && <span className="text-muted"> — {l.note}</span>}<span className="block text-xs text-faint">{l.who} · {showTime(l.createdAt)}</span></li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
