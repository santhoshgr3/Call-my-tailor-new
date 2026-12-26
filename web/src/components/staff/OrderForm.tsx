"use client";

import { useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import { Card, Field, inputCls } from "@/components/admin/ui";
import { BODY_OPTIONS, FITS, MEASURE_HINTS, fromInches, measureGroup, toNum, type StyleFeature } from "@/lib/staff/shared";
import { MEASURE_GROUPS } from "@/lib/staff/measure-catalog";
import { MeasurePicker } from "./MeasurePicker";

export type TypeOpt = { id: string; name: string; gender: string; price: number; measurements: string[]; styles: StyleFeature[] };

type Line = {
  key: number;
  productTypeId: string;
  name: string;
  description: string;
  qty: string;
  price: string;
  deliveryDate: string;
  isAlteration: boolean;
  hasReference: boolean;
  sourcingRequired: boolean;
  rush: boolean;
  customizations: string[];
  notes: string;
  measurements: Record<string, string>;
  unit: "in" | "cm";
  fit: string;
  body: Record<string, string>;
  bodyNote: string;
  trialDate: string;
  sampleGiven: boolean;
  videoLink: string;
};

const blank = (key: number): Line => ({
  key, productTypeId: "", name: "", description: "", qty: "1", price: "", deliveryDate: "",
  isAlteration: false, hasReference: false, sourcingRequired: false, rush: false,
  customizations: [], notes: "", measurements: {}, unit: "in", fit: "", body: {}, bodyNote: "", trialDate: "", sampleGiven: false, videoLink: "",
});

function Save() {
  const { pending } = useFormStatus();
  return (
    <button className="btn-brand" disabled={pending}>
      {pending ? "Saving…" : "Create order"}
    </button>
  );
}

export function OrderForm({
  types, sources, modes, action,
}: {
  types: TypeOpt[];
  sources: string[];
  modes: [string, string][];
  action: (fd: FormData) => void | Promise<void>;
}) {
  const [c, setC] = useState({ name: "", phone: "", address: "", reference: "", source: sources[0] ?? "", notes: "", email: "", dob: "", heardFrom: "" });
  const [lines, setLines] = useState<Line[]>([blank(1)]);
  const [advance, setAdvance] = useState("");
  const [mode, setMode] = useState("cash");
  const [next, setNext] = useState(2);
  const [picking, setPicking] = useState<number | null>(null);
  const [saved, setSaved] = useState<{ profile: Record<string, string>; on: string | null; orders: number } | null>(null);
  const byId = useMemo(() => new Map(types.map((t) => [t.id, t])), [types]);

  async function lookup(phone: string) {
    const d = phone.replace(/\D/g, "");
    if (d.length < 10) return setSaved(null);
    const r = await fetch(`/staff/api/client?phone=${d.slice(-10)}`).then((x) => x.json()).catch(() => null);
    if (!r?.found) return setSaved(null);
    setC((p) => ({ ...p, name: p.name || r.name, address: p.address || r.address }));
    setSaved({ profile: r.profile ?? {}, on: r.profileOn, orders: r.orders });
    // fill measurement boxes that are still empty on lines already chosen
    setLines((ls) => ls.map((l) => ({ ...l, measurements: Object.fromEntries(Object.entries(l.measurements).map(([k, v]) => [k, v || (r.profile?.[k] ? String(fromInches(Number(r.profile[k]), l.unit)) : "")])) })));
  }
  const upd = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const pick = (key: number, id: string) => {
    const t = byId.get(id);
    upd(key, t ? { productTypeId: id, name: t.name, price: String(t.price || ""), measurements: Object.fromEntries(t.measurements.map((m) => [m, saved?.profile[m] ? String(fromInches(Number(saved.profile[m]), "in")) : ""])) } : { productTypeId: "", measurements: {} });
  };
  const applyPick = (l: Line, names: string[]) => {
    const keep = Object.fromEntries(names.map((n) => [n, l.measurements[n] ?? (saved?.profile[n] ? String(fromInches(Number(saved.profile[n]), l.unit)) : "")]));
    upd(l.key, { measurements: keep });
    setPicking(null);
  };
  const setUnit = (l: Line, unit: "in" | "cm") => {
    if (unit === l.unit) return;
    const conv = Object.fromEntries(
      Object.entries(l.measurements).map(([k, v]) => {
        const n = toNum(v);
        return [k, Number.isFinite(n) ? String(Math.round((unit === "cm" ? n * 2.54 : n / 2.54) * 10) / 10) : v];
      }),
    );
    upd(l.key, { unit, measurements: conv });
  };
  const styleOf = (l: Line, f: StyleFeature) => l.customizations.find((x) => x.startsWith(`${f.name}: `))?.slice(f.name.length + 2) ?? "";
  const setStyle = (l: Line, f: StyleFeature, opt: string) => {
    const rest = l.customizations.filter((x) => !x.startsWith(`${f.name}: `));
    upd(l.key, { customizations: styleOf(l, f) === opt ? rest : [...rest, `${f.name}: ${opt}`] });
  };
  const total = lines.reduce((s, l) => s + (Number(l.price) || 0) * (Number(l.qty) || 0), 0);

  const payload = JSON.stringify({
    ...c,
    advance: Number(advance) || 0,
    advanceMode: mode,
    lines: lines.map((l) => ({
      productTypeId: l.productTypeId || undefined,
      name: l.name,
      description: l.description,
      qty: Number(l.qty) || 1,
      price: Number(l.price) || 0,
      deliveryDate: l.deliveryDate,
      isAlteration: l.isAlteration,
      hasReference: l.hasReference,
      sourcingRequired: l.sourcingRequired,
      rush: l.rush,
      customizations: l.customizations,
      notes: l.notes,
      measurements: l.measurements,
      unit: l.unit,
      fit: l.fit,
      trialDate: l.trialDate,
      sampleGiven: l.sampleGiven,
      videoLink: l.videoLink.trim(),
      bodyNotes: [...Object.entries(l.body).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`), l.bodyNote.trim()].filter(Boolean).join(" · "),
    })),
  });

  const flag = (l: Line, k: "isAlteration" | "hasReference" | "sourcingRequired" | "rush", label: string) => (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={l[k]} onChange={(e) => upd(l.key, { [k]: e.target.checked })} className="h-4 w-4" /> {label}
    </label>
  );

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="payload" value={payload} />
      <Card>
        <h2 className="mb-3 font-bold">Customer details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name *"><input value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} required className={inputCls} /></Field>
          <Field label="Mobile number *" hint="10 digits"><input value={c.phone} onChange={(e) => setC({ ...c, phone: e.target.value })} onBlur={(e) => lookup(e.target.value)} required type="tel" inputMode="numeric" className={inputCls} /></Field>
          <Field label="Address"><input value={c.address} onChange={(e) => setC({ ...c, address: e.target.value })} className={inputCls} /></Field>
          <Field label="Order source">
            <select value={c.source} onChange={(e) => setC({ ...c, source: e.target.value })} className={inputCls}>
              {sources.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Reference (who referred)"><input value={c.reference} onChange={(e) => setC({ ...c, reference: e.target.value })} className={inputCls} /></Field>
          <Field label="Email" hint="Optional"><input type="email" value={c.email} onChange={(e) => setC({ ...c, email: e.target.value })} className={inputCls} /></Field>
          <Field label="Date of birth" hint="Optional, for birthday offers"><input type="date" value={c.dob} onChange={(e) => setC({ ...c, dob: e.target.value })} className={inputCls} /></Field>
          <Field label="How did the customer find you?" hint="Optional">
            <select value={c.heardFrom} onChange={(e) => setC({ ...c, heardFrom: e.target.value })} className={inputCls}>
              <option value="">—</option>
              {["Instagram", "Facebook", "Google search", "Friend / family", "Walk-in", "WhatsApp", "Advertisement", "Other"].map((x) => <option key={x}>{x}</option>)}
            </select>
          </Field>
        </div>
        {saved && (
          <p className="mt-3 rounded-lg bg-green-50 p-2.5 text-sm font-semibold text-green-800">
            Returning customer ({saved.orders} earlier order{saved.orders === 1 ? "" : "s"}).{" "}
            {Object.keys(saved.profile).length ? `Saved measurements from ${saved.on ?? "earlier"} will fill in automatically — please re-check them with the customer.` : "No measurements saved yet."}
          </p>
        )}
      </Card>

      {lines.map((l, i) => {
        return (
          <Card key={l.key}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-bold">Product {i + 1}</h2>
              {lines.length > 1 && (
                <button type="button" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} className="rounded border border-red-300 px-2 py-1 text-xs font-semibold text-red-600">Remove</button>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Product type">
                <select value={l.productTypeId} onChange={(e) => pick(l.key, e.target.value)} className={inputCls}>
                  <option value="">Other (type the name)</option>
                  {types.map((x) => <option key={x.id} value={x.id}>{x.name}{x.gender !== "unisex" ? ` (${x.gender})` : ""}</option>)}
                </select>
              </Field>
              <Field label="Product name *"><input value={l.name} onChange={(e) => upd(l.key, { name: e.target.value })} required className={inputCls} /></Field>
              <Field label="Description (colour, fabric)"><input value={l.description} onChange={(e) => upd(l.key, { description: e.target.value })} className={inputCls} /></Field>
              <Field label="Delivery date *"><input type="date" value={l.deliveryDate} onChange={(e) => upd(l.key, { deliveryDate: e.target.value })} required className={inputCls} /></Field>
              <Field label="First trial / fitting date" hint="Optional"><input type="date" value={l.trialDate} max={l.deliveryDate || undefined} onChange={(e) => upd(l.key, { trialDate: e.target.value })} className={inputCls} /></Field>
              <Field label="Price per piece (₹)"><input type="number" min={0} inputMode="numeric" value={l.price} onChange={(e) => upd(l.key, { price: e.target.value })} className={inputCls} /></Field>
              <Field label="Quantity"><input type="number" min={1} inputMode="numeric" value={l.qty} onChange={(e) => upd(l.key, { qty: e.target.value })} className={inputCls} /></Field>
            </div>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
              {flag(l, "isAlteration", "Alteration order")}
              {flag(l, "hasReference", "Reference garment available")}
              {flag(l, "sourcingRequired", "Sourcing required")}
              {flag(l, "rush", "Rush")}
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={l.sampleGiven} onChange={(e) => upd(l.key, { sampleGiven: e.target.checked })} className="h-4 w-4" /> Sample garment given</label>
            </div>
            {(
              <div className="mt-4 rounded-xl border border-line bg-soft/50 p-3">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase text-faint">Measurements ({l.unit === "cm" ? "centimetres" : "inches"})</p>
                  <button type="button" onClick={() => setPicking(l.key)} className="rounded-full bg-brand px-3 py-1 text-xs font-bold text-white">＋ Choose measurements</button>
                  <div className="flex gap-1">
                    {(["in", "cm"] as const).map((u) => (
                      <button key={u} type="button" onClick={() => setUnit(l, u)} className={`rounded-full border px-3 py-0.5 text-xs font-bold ${l.unit === u ? "border-brand bg-brand text-white" : "border-line bg-white text-muted"}`}>{u === "in" ? "Inches" : "Cm"}</button>
                    ))}
                  </div>
                </div>
                {Object.keys(l.measurements).length === 0 && <p className="mb-3 text-sm text-muted">No measurements chosen. Pick a product type above, or press <b>Choose measurements</b> to select them with pictures.</p>}
                {MEASURE_GROUPS.map((g) => {
                  const names = Object.keys(l.measurements).filter((m) => measureGroup(m) === g);
                  if (!names.length) return null;
                  return (
                    <div key={g} className="mb-3">
                      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-brand">{g}</p>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                        {names.map((m) => {
                          const v = l.measurements[m] ?? "";
                          const bad = v.trim() !== "" && !Number.isFinite(toNum(v));
                          return (
                            <label key={m} className="block text-xs font-semibold text-muted" title={MEASURE_HINTS[m]}>
                              <span className="flex items-center justify-between">{m}<button type="button" aria-label={`Remove ${m}`} onClick={() => upd(l.key, { measurements: Object.fromEntries(Object.entries(l.measurements).filter(([k]) => k !== m)) })} className="px-1 text-faint hover:text-brand">×</button></span>
                              <input value={v} onChange={(e) => upd(l.key, { measurements: { ...l.measurements, [m]: e.target.value } })} inputMode="decimal" placeholder={l.unit} aria-invalid={bad} className={`${inputCls} mt-1 ${bad ? "!border-red-500" : ""}`} />
                              {MEASURE_HINTS[m] && <span className="mt-0.5 block text-[10px] font-normal leading-tight text-faint">{MEASURE_HINTS[m]}</span>}
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
                <div className="mt-4 grid gap-3 sm:grid-cols-4">
                  <label className="block text-xs font-semibold text-muted">Fit
                    <select value={l.fit} onChange={(e) => upd(l.key, { fit: e.target.value })} className={`${inputCls} mt-1`}>
                      <option value="">—</option>
                      {Object.entries(FITS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                    </select>
                  </label>
                  {BODY_OPTIONS.map((o) => (
                    <label key={o.key} className="block text-xs font-semibold text-muted">{o.key}
                      <select value={l.body[o.key] ?? ""} onChange={(e) => upd(l.key, { body: { ...l.body, [o.key]: e.target.value } })} className={`${inputCls} mt-1`}>
                        <option value="">—</option>
                        {o.choices.map((x) => <option key={x}>{x}</option>)}
                      </select>
                    </label>
                  ))}
                  <label className="block text-xs font-semibold text-muted sm:col-span-4">Other body notes for the cutter
                    <input value={l.bodyNote} onChange={(e) => upd(l.key, { bodyNote: e.target.value })} placeholder="e.g. right shoulder lower, prefers longer jacket" className={`${inputCls} mt-1`} />
                  </label>
                </div>
              </div>
            )}
            {(byId.get(l.productTypeId)?.styles ?? []).length > 0 && (
              <div className="mt-4 rounded-xl border border-line bg-soft/50 p-3">
                <p className="mb-2 text-xs font-bold uppercase text-faint">Style options</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {byId.get(l.productTypeId)!.styles.map((f) => (
                    <div key={f.name}>
                      <p className="mb-1 text-xs font-semibold text-muted">{f.name}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {f.options.map((o) => (
                          <button key={o} type="button" onClick={() => setStyle(l, f, o)} aria-pressed={styleOf(l, f) === o} className={`rounded-full border px-3 py-1 text-xs font-semibold ${styleOf(l, f) === o ? "border-brand bg-brand text-white" : "border-line bg-white text-muted"}`}>{o}</button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-faint">{(byId.get(l.productTypeId)?.styles ?? []).length ? "Other customizations" : "Customizations"}</span>
                  <button type="button" onClick={() => upd(l.key, { customizations: [...l.customizations, ""] })} className="rounded bg-brand px-2 py-0.5 text-xs font-semibold text-white">+ Add</button>
                </div>
                {l.customizations.map((cz, ci) => (byId.get(l.productTypeId)?.styles ?? []).some((f) => cz.startsWith(`${f.name}: `)) ? null : (
                  <div key={ci} className="mb-2 flex gap-2">
                    <input value={cz} placeholder="e.g. Boat neck, back zip" onChange={(e) => upd(l.key, { customizations: l.customizations.map((x, j) => (j === ci ? e.target.value : x)) })} className={inputCls} />
                    <button type="button" aria-label="Remove" onClick={() => upd(l.key, { customizations: l.customizations.filter((_, j) => j !== ci) })} className="px-2 text-faint hover:text-brand">×</button>
                  </div>
                ))}
              </div>
              <div className="space-y-3">
                <Field label="Special instructions"><textarea value={l.notes} onChange={(e) => upd(l.key, { notes: e.target.value })} rows={3} className={inputCls} /></Field>
                <Field label="Reference video link" hint="Optional (YouTube, Instagram ...)"><input type="url" value={l.videoLink} onChange={(e) => upd(l.key, { videoLink: e.target.value })} placeholder="https://" className={inputCls} /></Field>
              </div>
            </div>
          </Card>
        );
      })}

      {picking !== null && (() => {
        const pl = lines.find((x) => x.key === picking);
        return pl ? <MeasurePicker chosen={Object.keys(pl.measurements)} onDone={(n) => applyPick(pl, n)} onClose={() => setPicking(null)} /> : null;
      })()}
      <button type="button" onClick={() => { setLines((ls) => [...ls, blank(next)]); setNext(next + 1); }} className="w-full rounded-lg border border-dashed border-brand py-2 text-sm font-semibold text-brand">
        + Add product
      </button>

      <Card>
        <h2 className="mb-3 font-bold">Payment &amp; notes</h2>
        <p className="mb-3 text-sm">Order total: <b>₹{total.toLocaleString("en-IN")}</b></p>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Advance received (₹)"><input type="number" min={0} max={total || undefined} inputMode="numeric" value={advance} onChange={(e) => setAdvance(e.target.value)} className={inputCls} /></Field>
          <Field label="Paid by">
            <select value={mode} onChange={(e) => setMode(e.target.value)} className={inputCls}>
              {modes.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="Order notes" className="sm:col-span-3"><textarea value={c.notes} onChange={(e) => setC({ ...c, notes: e.target.value })} rows={2} className={inputCls} /></Field>
        </div>
      </Card>
      <Save />
    </form>
  );
}
