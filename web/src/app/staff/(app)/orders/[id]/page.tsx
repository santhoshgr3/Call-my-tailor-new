import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can, ACTIVE_LINE, LINE_STATUS, PAY_MODES, parseList, parseMap, type LineStatus } from "@/lib/staff/shared";
import { addPayment, addSourcing, assignTask, outsourceTask, setLine, setSourcing, taskAction, updateLine } from "@/lib/staff/order-actions";
import { deleteImage } from "@/lib/staff/ops-actions";
import { ImageUpload } from "@/components/staff/ImageUpload";
import { balances } from "@/lib/staff/data";
import { rupees, isoDay, showDay, showTime, daysLeft } from "@/lib/staff/format";
import { Card, Field, inputCls, SubmitButton } from "@/components/admin/ui";
import { Pill, STATUS_TONE, Notice } from "@/components/staff/ui";

const TASK_TONE: Record<string, string> = {
  pending: "bg-slate-100 text-slate-600",
  assigned: "bg-violet-100 text-violet-700",
  in_progress: "bg-blue-100 text-blue-700",
  done: "bg-green-100 text-green-700",
};
const TASK_LABEL: Record<string, string> = { pending: "Not assigned", assigned: "Assigned", in_progress: "In progress", done: "Done" };

export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string }> }) {
  await requireStaff(can.orders);
  const { id } = await params;
  const sp = await searchParams;
  const o = await db.staffOrder.findUnique({
    where: { id },
    include: {
      client: true,
      lines: { orderBy: { createdAt: "asc" }, include: { productType: { select: { measurements: true } }, images: { select: { id: true }, orderBy: { createdAt: "asc" } }, sourcing: { orderBy: { createdAt: "asc" }, include: { vendor: { select: { name: true } } } }, tasks: { orderBy: { seq: "asc" }, include: { assignedTo: { select: { name: true } }, vendor: { select: { name: true } } } } } },
      payments: { orderBy: { createdAt: "desc" } },
      logs: { orderBy: { createdAt: "desc" }, take: 60 },
    },
  });
  if (!o) notFound();
  const vendors = await db.vendor.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } });
  const staff = await db.staff.findMany({ where: { isActive: true }, select: { id: true, name: true, workRole: { select: { name: true, tasks: true } } }, orderBy: { name: "asc" } });
  const b = (await balances([o.id])).get(o.id) ?? { total: 0, paid: 0, due: 0 };
  const back = `/staff/orders/${o.id}`;

  const share = encodeURIComponent(
    `Hello ${o.client.name}, your order #${o.number} at Call My Tailor:\n` +
      o.lines.filter((l) => l.status !== "cancelled").map((l) => `• ${l.name} × ${l.qty} — ${rupees(l.price * l.qty)}`).join("\n") +
      `\nTotal ${rupees(b.total)} · Paid ${rupees(b.paid)} · Balance ${rupees(b.due)}`,
  );

  const Act = ({ lineId, act, label, tone = "btn-outline" }: { lineId: string; act: string; label: string; tone?: string }) => (
    <form action={setLine}>
      <input type="hidden" name="lineId" value={lineId} />
      <input type="hidden" name="act" value={act} />
      <button className={`${tone} !px-2.5 !py-1 !text-[11px]`}>{label}</button>
    </form>
  );

  return (
    <div className="space-y-4">
      <Notice error={sp.error} saved={sp.saved} errors={{ amount: "The payment can't be more than the balance." }} />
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
            <a href={`https://wa.me/91${o.client.phone}?text=${share}`} target="_blank" rel="noreferrer" className="btn-outline !py-1.5 !text-[11px]">Share via WhatsApp</a>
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
                <p className="mt-1 text-sm">Delivery: <b>{showDay(l.deliveryDate)}</b> {d && <Pill tone={d.tone}>{d.label}</Pill>}</p>
              </div>
              <div className="flex flex-wrap gap-1">
                <Pill tone={STATUS_TONE[l.status]}>{LINE_STATUS[l.status as LineStatus]}</Pill>
                {l.rush && <Pill tone="bg-red-100 text-red-700">Rush</Pill>}
                {l.hold && <Pill tone="bg-slate-200 text-slate-700">Hold</Pill>}
                {l.isAlteration && <Pill tone="bg-amber-100 text-amber-700">Alteration</Pill>}
                {l.hasReference && <Pill>Reference garment</Pill>}
                {l.sourcingRequired && <Pill>Sourcing</Pill>}
              </div>
            </div>

            {parseList(l.customizations).length > 0 && <p className="mt-2 text-sm"><b>Customizations:</b> {parseList(l.customizations).join(" · ")}</p>}
            {l.notes && <p className="mt-1 whitespace-pre-line text-sm"><b>Notes:</b> {l.notes}</p>}
            {meas.length > 0 && (
              <p className="mt-2 text-sm"><b>Measurements:</b> {meas.map(([k, v]) => `${k} ${v}`).join(" · ")}</p>
            )}

            {l.tasks.length > 0 && (
              <div className="mt-3 overflow-x-auto">
                <p className="mb-1 text-xs font-bold uppercase text-faint">Work steps ({done}/{l.tasks.length} done)</p>
                <table className="w-full min-w-[520px] text-sm">
                  <tbody>
                    {l.tasks.map((t, i) => {
                      const waiting = l.tasks.slice(0, i).some((x) => x.status !== "done");
                      const choices = staff.filter((s) => parseList(s.workRole?.tasks).includes(t.name));
                      const list = choices.length ? choices : staff;
                      return (
                        <tr key={t.id} className="border-t border-line">
                          <td className="py-2 pr-2 font-semibold">{t.seq}. {t.name}</td>
                          <td className="pr-2"><Pill tone={TASK_TONE[t.status]}>{TASK_LABEL[t.status]}</Pill></td>
                          <td className="pr-2">
                            {t.status === "done" ? <span className="text-muted">{t.assignedTo?.name ?? t.vendor?.name}</span> : (<>
                              {t.vendor && <p className="mb-1 text-xs font-semibold text-violet-700">Outsourced to {t.vendor.name}{t.dueOn ? ` · back by ${showDay(t.dueOn)}` : ""}</p>}
                              <form action={assignTask} className="flex gap-1">
                                <input type="hidden" name="taskId" value={t.id} />
                                <input type="hidden" name="back" value={back} />
                                <select name="staffId" defaultValue={t.assignedToId ?? ""} className="rounded border border-line px-1.5 py-1 text-xs">
                                  <option value="">Unassigned</option>
                                  {list.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                                </select>
                                <button className="btn-outline !px-2 !py-1 !text-[11px]">Set</button>
                              </form>
                              {vendors.length > 0 && (
                                <form action={outsourceTask} className="mt-1 flex gap-1">
                                  <input type="hidden" name="taskId" value={t.id} />
                                  <input type="hidden" name="back" value={back} />
                                  <select name="vendorId" defaultValue={t.vendorId ?? ""} className="rounded border border-line px-1.5 py-1 text-xs"><option value="">Outsource to…</option>{vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select>
                                  <input type="date" name="dueOn" defaultValue={isoDay(t.dueOn)} className="rounded border border-line px-1.5 py-1 text-xs" aria-label="Back by" />
                                  <button className="btn-outline !px-2 !py-1 !text-[11px]">Go</button>
                                </form>
                              )}
                            </>)}
                          </td>
                          <td className="text-right">
                            <form action={taskAction} className="inline-flex gap-1">
                              <input type="hidden" name="taskId" value={t.id} />
                              <input type="hidden" name="back" value={back} />
                              {t.status === "done" ? (
                                <button name="act" value="reopen" className="text-xs text-faint hover:text-brand">Reopen</button>
                              ) : waiting ? (
                                <span className="text-xs text-faint">Waiting for previous step</span>
                              ) : (
                                <>
                                  {t.status !== "in_progress" && <button name="act" value="start" className="btn-outline !px-2 !py-1 !text-[11px]">Start</button>}
                                  <button name="act" value="done" className="btn-brand !px-2 !py-1 !text-[11px]">Done</button>
                                </>
                              )}
                            </form>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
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
              {l.status !== "cancelled" && l.status !== "delivered" && <Act lineId={l.id} act="cancelled" label="Cancel" />}
              {["cancelled", "delivered"].includes(l.status) && <Act lineId={l.id} act="current" label="Reopen" />}
            </div>

            <div className="mt-3 border-t border-line pt-3">
              <p className="mb-1 text-xs font-bold uppercase text-faint">Reference photos</p>
              <div className="flex flex-wrap gap-2">
                {l.images.map((im) => (
                  <div key={im.id} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <a href={`/staff/img/${im.id}`} target="_blank" rel="noreferrer"><img src={`/staff/img/${im.id}`} alt="Reference" className="h-20 w-20 rounded-lg border border-line object-cover" /></a>
                    <form action={deleteImage} className="absolute right-0.5 top-0.5"><input type="hidden" name="id" value={im.id} /><input type="hidden" name="back" value={back} /><button aria-label="Delete photo" className="rounded-full bg-white/90 px-1.5 text-xs font-bold text-brand">×</button></form>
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
                <Field label="Notes" className="sm:col-span-3"><textarea name="notes" rows={2} defaultValue={l.notes ?? ""} className={inputCls} /></Field>
                {[...new Set([...parseList(l.productType?.measurements), ...meas.map(([k]) => k)])].map((k) => (
                  <Field key={k} label={k}><input name={`m_${k}`} defaultValue={parseMap(l.measurements)[k]} className={inputCls} /></Field>
                ))}
                <div className="sm:col-span-3"><SubmitButton>Save changes</SubmitButton></div>
              </form>
            </details>
          </Card>
        );
      })}

      <Card>
        <h2 className="mb-2 font-bold">Payments</h2>
        <p className="text-sm">Total <b>{rupees(b.total)}</b> · Paid <b className="text-green-700">{rupees(b.paid)}</b> · Balance <b className={b.due ? "text-brand" : ""}>{rupees(b.due)}</b></p>
        {o.payments.length > 0 && (
          <ul className="mt-2 text-sm text-muted">
            {o.payments.map((p) => <li key={p.id}>{rupees(p.amount)} · {PAY_MODES[p.mode as keyof typeof PAY_MODES] ?? p.mode}{p.note ? ` · ${p.note}` : ""} · {showTime(p.createdAt)} · {p.createdBy}</li>)}
          </ul>
        )}
        {b.due > 0 && true && (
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
