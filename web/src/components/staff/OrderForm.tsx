"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { Card, Field, inputCls } from "@/components/admin/ui";
import { BODY_OPTIONS, FITS, MEASURE_HINTS, fromInches, measureGroup, toNum, type StyleFeature } from "@/lib/staff/shared";
import { MEASURE_GROUPS } from "@/lib/staff/measure-catalog";
import { MeasurePicker } from "./MeasurePicker";
import { newRef, removeDraft, saveDraft, useDrafts, useOnline } from "./drafts";

export type TypeOpt = { id: string; name: string; gender: string; price: number; leadDays: number; measurements: string[]; styles: StyleFeature[] };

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
  other: boolean; // a product that is not on the list
  sampleGiven: boolean;
  videoLink: string;
};

const blank = (key: number): Line => ({
  key, productTypeId: "", name: "", description: "", qty: "1", price: "", deliveryDate: "",
  isAlteration: false, hasReference: false, sourcingRequired: false, rush: false,
  customizations: [], notes: "", measurements: {}, unit: "in", fit: "", body: {}, bodyNote: "", trialDate: "", other: false, sampleGiven: false, videoLink: "",
});

type Saved = { profile: Record<string, string>; on: string | null; orders: number };
type Customer = { name: string; phone: string; address: string; reference: string; source: string; notes: string; email: string; dob: string; heardFrom: string };
type DraftData = { c: Customer; lines: Line[]; advance: string; mode: string; saved: Saved | null; visitId?: string };

/** What is already known when the order starts from a home visit. */
export type Prefill = { visitId: string; name: string; phone: string; address: string; notes: string; saved: Saved | null; items: { title: string; qty: number; price: number }[] };

const inDays = (n: number) => new Date(Date.now() + n * 864e5 + 330 * 60_000).toISOString().slice(0, 10);

function fromVisit(p: Prefill, types: TypeOpt[]): Line[] {
  if (!p.items.length) return [blank(1)];
  return p.items.map((it, i) => {
    const t = types.find((x) => x.name.toLowerCase() === it.title.toLowerCase());
    return {
      ...blank(i + 1),
      productTypeId: t?.id ?? "",
      other: !t,
      name: t?.name ?? it.title,
      qty: String(it.qty),
      price: String(it.price || t?.price || ""),
      deliveryDate: t ? inDays(t.leadDays) : "",
      measurements: Object.fromEntries((t?.measurements ?? []).map((m) => [m, p.saved?.profile[m] ?? ""])),
    };
  });
}

export function OrderForm({
  types, sources, modes, action, staffId, prefill,
}: {
  staffId: string;
  prefill?: Prefill;
  types: TypeOpt[];
  sources: string[];
  modes: [string, string][];
  action: (fd: FormData) => void | Promise<void>;
}) {
  const emptyCustomer: Customer = { name: "", phone: "", address: "", reference: "", source: sources[0] ?? "", notes: "", email: "", dob: "", heardFrom: "" };
  const [c, setC] = useState<Customer>(() => (prefill ? { ...emptyCustomer, name: prefill.name, phone: prefill.phone, address: prefill.address, notes: prefill.notes, source: "Home visit" } : emptyCustomer));
  const [lines, setLines] = useState<Line[]>(() => (prefill ? fromVisit(prefill, types) : [blank(1)]));
  const [visitId, setVisitId] = useState(prefill?.visitId);
  const [advance, setAdvance] = useState("");
  const [mode, setMode] = useState("cash");
  const [picking, setPicking] = useState<number | null>(null);
  const [saved, setSaved] = useState<Saved | null>(prefill?.saved ?? null);
  const [msg, setMsg] = useState("");
  const [busy, start] = useTransition();
  const online = useOnline();
  // Every order being typed has its own reference: the draft on this phone, and the server's double-send guard.
  const ref = useRef<string | null>(null);
  const [openRef, setOpenRef] = useState<string | null>(null);
  const drafts = useDrafts<DraftData>(staffId).filter((d) => d.ref !== openRef);
  const state = JSON.stringify({ c, lines, advance, mode, saved, visitId } satisfies DraftData);
  const untouched = useRef(state);
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);

  useEffect(() => {
    if (state === untouched.current) return;
    const t = setTimeout(() => {
      ref.current ??= newRef();
      saveDraft(staffId, ref.current, JSON.parse(state));
      setOpenRef(ref.current);
    }, 300);
    return () => clearTimeout(t);
  }, [state, staffId]);

  function load(d: DraftData, r: string | null) {
    untouched.current = JSON.stringify({ c: d.c, lines: d.lines, advance: d.advance, mode: d.mode, saved: d.saved, visitId: d.visitId });
    ref.current = r;
    setOpenRef(r);
    setC(d.c);
    setLines(d.lines);
    setAdvance(d.advance);
    setMode(d.mode);
    setSaved(d.saved);
    setVisitId(d.visitId);
    setMsg("");
    window.scrollTo({ top: 0 });
  }
  /** Keep this one on the phone and give an empty form for the next customer (works without internet). */
  function later() {
    ref.current ??= newRef();
    saveDraft(staffId, ref.current, JSON.parse(state));
    load({ c: emptyCustomer, lines: [blank(1)], advance: "", mode: "cash", saved: null }, null);
  }

  function problem(): string {
    const d = c.phone.replace(/\D/g, "");
    if (d.length < 10) return "Enter the customer's 10-digit mobile number.";
    if ((Number(advance) || 0) > total) return "The advance can't be more than the total.";
    for (const l of lines) for (const [k, v] of Object.entries(l.measurements)) {
      if (!v.trim()) continue;
      const n = toNum(v);
      if (!Number.isFinite(n) || n <= 0 || n > (l.unit === "cm" ? 400 : 160)) return `${l.name}: check "${k}" (${v}). Use 40, 40.5 or 40 1/2.`;
    }
    return "";
  }
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const bad = problem();
    if (bad) return setMsg(bad);
    ref.current ??= newRef();
    saveDraft(staffId, ref.current, JSON.parse(state));
    setOpenRef(ref.current);
    if (!navigator.onLine) return setMsg("No internet. This order is kept on your phone. Press Create order again when you have signal.");
    setMsg("");
    const fd = new FormData();
    fd.set("payload", JSON.stringify({ ...payload, clientRef: ref.current }));
    start(async () => {
      try {
        await action(fd);
      } catch (err) {
        unstable_rethrow(err); // moving on to the saved order
        setMsg("The order could not be sent. It is kept on your phone. Press Create order again; it will not be made twice.");
      }
    });
  }

  /** A measurement already known for this person: from an earlier visit, or another item in this order (inches). */
  const known = (name: string, except: number) => {
    for (const l of lines) {
      if (l.key === except || !l.measurements[name]) continue;
      const n = toNum(l.measurements[name]);
      if (Number.isFinite(n) && n > 0) return l.unit === "cm" ? n / 2.54 : n;
    }
    const n = Number(saved?.profile[name]);
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  const fill = (name: string, except: number, unit: "in" | "cm") => {
    const n = known(name, except);
    return n === null ? "" : String(fromInches(n, unit));
  };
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
    const old = byId.get(lines.find((x) => x.key === key)?.productTypeId ?? "");
    const keepFree = (cz: string[]) => cz.filter((c) => !(old?.styles ?? []).some((f) => c.startsWith(`${f.name}: `)));
    setLines((ls) => ls.map((l) => {
      if (l.key !== key) return l;
      if (!t) return { ...l, productTypeId: "", other: id === "__other", name: old && l.name === old.name ? "" : l.name, measurements: {}, customizations: keepFree(l.customizations) };
      return {
        ...l,
        productTypeId: id,
        other: false,
        name: t.name,
        price: String(t.price || ""),
        deliveryDate: l.deliveryDate || inDays(t.leadDays),
        measurements: Object.fromEntries(t.measurements.map((m) => [m, fill(m, key, l.unit)])),
        customizations: keepFree(l.customizations),
      };
    }));
  };
  const applyPick = (l: Line, names: string[]) => {
    const keep = Object.fromEntries(names.map((n) => [n, l.measurements[n] ?? fill(n, l.key, l.unit)]));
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
  const setStyle = (l: Line, f: StyleFeature, opt: string) =>
    setLines((ls) => ls.map((x) => {
      if (x.key !== l.key) return x;
      const rest = x.customizations.filter((c) => !c.startsWith(`${f.name}: `));
      return { ...x, customizations: styleOf(x, f) === opt ? rest : [...rest, `${f.name}: ${opt}`] };
    }));
  const total = lines.reduce((s, l) => s + (Number(l.price) || 0) * (Number(l.qty) || 0), 0);

  const payload = {
    ...c,
    visitId,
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
  };

  const flag = (l: Line, k: "isAlteration" | "hasReference" | "sourcingRequired" | "rush", label: string) => (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={l[k]} onChange={(e) => upd(l.key, { [k]: e.target.checked })} className="h-4 w-4" /> {label}
    </label>
  );

  const sel = "block w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm";
  const groups = [["female", "Women"], ["male", "Men"], ["unisex", "Both"]] as const;

  return (
    <form onSubmit={submit} className="space-y-5 pb-44 sm:pb-28">
      {!online && <p role="status" className="rounded-lg bg-amber-100 p-3 text-sm font-semibold text-amber-900">No internet right now. Keep typing: everything is saved on this phone.</p>}
      {drafts.length > 0 && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3">
          <p className="text-sm font-bold text-amber-900">Not sent yet ({drafts.length})</p>
          <ul className="mt-1 divide-y divide-amber-200">
            {drafts.map((d) => (
              <li key={d.ref} className="flex items-center justify-between gap-2 py-2 text-sm">
                <span className="min-w-0 truncate"><b>{d.data.c.name || d.data.c.phone || "No name yet"}</b> · {d.data.lines.filter((l) => l.name).map((l) => l.name).join(", ") || "no items"}</span>
                <span className="flex shrink-0 gap-2">
                  <button type="button" onClick={() => load(d.data, d.ref)} className="rounded bg-brand px-3 py-1.5 text-xs font-bold text-white">Continue</button>
                  <button type="button" onClick={() => { if (confirm("Delete this unfinished order from your phone?")) removeDraft(staffId, d.ref); }} className="px-1 text-xs font-semibold text-red-600">Delete</button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Card>
        <h2 className="mb-3 text-lg font-bold">Customer</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Mobile number *" hint="10 digits"><input value={c.phone} onChange={(e) => setC({ ...c, phone: e.target.value })} onBlur={(e) => lookup(e.target.value)} required type="tel" inputMode="numeric" autoFocus className={inputCls} /></Field>
          <Field label="Name *"><input value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} required className={inputCls} /></Field>
          <Field label="Address"><input value={c.address} onChange={(e) => setC({ ...c, address: e.target.value })} className={inputCls} /></Field>
        </div>
        {saved && (
          <p className="mt-3 rounded-lg bg-green-50 p-2.5 text-sm font-semibold text-green-800">
            Returning customer ({saved.orders} earlier order{saved.orders === 1 ? "" : "s"}).{" "}
            {Object.keys(saved.profile).length ? `Saved measurements from ${saved.on ?? "earlier"} will fill in automatically — please re-check them with the customer.` : "No measurements saved yet."}
          </p>
        )}
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-semibold text-brand">More customer details (source, email, birthday …)</summary>
          <div className="mt-3 grid gap-4 sm:grid-cols-3">
            <Field label="Order source">
              <select value={c.source} onChange={(e) => setC({ ...c, source: e.target.value })} className={inputCls}>
                {sources.map((s) => <option key={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="Reference (who referred)"><input value={c.reference} onChange={(e) => setC({ ...c, reference: e.target.value })} className={inputCls} /></Field>
            <Field label="How did they find you?">
              <select value={c.heardFrom} onChange={(e) => setC({ ...c, heardFrom: e.target.value })} className={inputCls}>
                <option value="">—</option>
                {["Instagram", "Facebook", "Google search", "Friend / family", "Walk-in", "WhatsApp", "Advertisement", "Other"].map((x) => <option key={x}>{x}</option>)}
              </select>
            </Field>
            <Field label="Email"><input type="email" value={c.email} onChange={(e) => setC({ ...c, email: e.target.value })} className={inputCls} /></Field>
            <Field label="Date of birth"><input type="date" value={c.dob} onChange={(e) => setC({ ...c, dob: e.target.value })} className={inputCls} /></Field>
          </div>
        </details>
      </Card>

      {lines.map((l, i) => {
        const t = byId.get(l.productTypeId);
        const feats = t?.styles ?? [];
        const nMeas = Object.keys(l.measurements).length;
        const nStyle = feats.filter((f) => styleOf(l, f)).length;
        return (
          <Card key={l.key}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-lg font-bold"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-sm text-white">{i + 1}</span> Item</h2>
              {lines.length > 1 && (
                <button type="button" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} className="rounded border border-red-300 px-2 py-1 text-xs font-semibold text-red-600">Remove item</button>
              )}
            </div>

            <label className="block text-xs font-bold uppercase text-faint">Select product *
              <select value={l.other ? "__other" : l.productTypeId} onChange={(e) => pick(l.key, e.target.value)} required className={`${sel} mt-1 text-base font-semibold normal-case text-ink`}>
                <option value="">Select a product…</option>
                {groups.map(([g, label]) => {
                  const items = types.filter((x) => x.gender === g);
                  return items.length ? <optgroup key={g} label={label}>{items.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup> : null;
                })}
                <option value="__other">Other (not in the list)</option>
              </select>
            </label>
            {l.other && (
              <Field label="Product name *" className="mt-3"><input value={l.name} onChange={(e) => upd(l.key, { name: e.target.value })} required placeholder="e.g. Saree fall and pico" className={inputCls} /></Field>
            )}
            {types.length === 0 && <p className="mt-2 text-xs text-amber-700">No products set up yet. Add them under Products to pick from a list.</p>}

            <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Field label="Price per piece (₹)"><input type="number" min={0} inputMode="numeric" value={l.price} onChange={(e) => upd(l.key, { price: e.target.value })} className={inputCls} /></Field>
              <Field label="Quantity"><input type="number" min={1} inputMode="numeric" value={l.qty} onChange={(e) => upd(l.key, { qty: e.target.value })} className={inputCls} /></Field>
              <Field label="Delivery date *"><input type="date" value={l.deliveryDate} onChange={(e) => upd(l.key, { deliveryDate: e.target.value })} required className={inputCls} /></Field>
              <Field label="First trial date"><input type="date" value={l.trialDate} max={l.deliveryDate || undefined} onChange={(e) => upd(l.key, { trialDate: e.target.value })} className={inputCls} /></Field>
            </div>

            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
              {flag(l, "isAlteration", "Alteration")}
              {flag(l, "rush", "Rush / urgent")}
              {flag(l, "sourcingRequired", "Cloth to be arranged")}
              {flag(l, "hasReference", "Reference garment")}
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={l.sampleGiven} onChange={(e) => upd(l.key, { sampleGiven: e.target.checked })} className="h-4 w-4" /> Sample garment given</label>
            </div>

            {feats.length > 0 && (
              <details open className="mt-4 rounded-xl border border-line bg-soft/40">
                <summary className="cursor-pointer px-4 py-3 text-sm font-bold">Style options <span className="font-normal text-faint">· {nStyle} of {feats.length} chosen</span></summary>
                <div className="grid gap-4 px-4 pb-4 sm:grid-cols-2">
                  {feats.map((f) => (
                    <div key={f.name}>
                      <p className="mb-1.5 text-xs font-semibold text-muted">{f.name}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {f.options.map((o) => (
                          <button key={o} type="button" onClick={() => setStyle(l, f, o)} aria-pressed={styleOf(l, f) === o} className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold ${styleOf(l, f) === o ? "border-brand bg-brand text-white" : "border-line bg-white text-muted hover:border-brand"}`}>{o}</button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </details>
            )}

            <details open className="mt-3 rounded-xl border border-line bg-soft/40">
              <summary className="cursor-pointer px-4 py-3 text-sm font-bold">Measurements <span className="font-normal text-faint">· {nMeas} point{nMeas === 1 ? "" : "s"} · {l.unit === "cm" ? "centimetres" : "inches"}</span></summary>
              <div className="px-4 pb-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <button type="button" onClick={() => setPicking(l.key)} className="rounded-full bg-brand px-4 py-1.5 text-xs font-bold text-white">＋ Choose measurements</button>
                  <div className="flex gap-1">
                    {(["in", "cm"] as const).map((u) => (
                      <button key={u} type="button" onClick={() => setUnit(l, u)} className={`rounded-full border px-3 py-1 text-xs font-bold ${l.unit === u ? "border-brand bg-brand text-white" : "border-line bg-white text-muted"}`}>{u === "in" ? "Inches" : "Cm"}</button>
                    ))}
                  </div>
                </div>
                {nMeas === 0 && <p className="mb-3 text-sm text-muted">No measurements yet. Pick a product above, or press <b>Choose measurements</b>.</p>}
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
            </details>

            <details className="mt-3 rounded-xl border border-line bg-soft/40">
              <summary className="cursor-pointer px-4 py-3 text-sm font-bold">Instructions &amp; extras <span className="font-normal text-faint">· colour, notes, video, extra customizations</span></summary>
              <div className="grid gap-4 px-4 pb-4 sm:grid-cols-2">
                <Field label="Description (colour, fabric)"><input value={l.description} onChange={(e) => upd(l.key, { description: e.target.value })} className={inputCls} /></Field>
                <Field label="Reference video link"><input type="url" value={l.videoLink} onChange={(e) => upd(l.key, { videoLink: e.target.value })} placeholder="https://" className={inputCls} /></Field>
                <Field label="Special instructions" className="sm:col-span-2"><textarea value={l.notes} onChange={(e) => upd(l.key, { notes: e.target.value })} rows={2} className={inputCls} /></Field>
                <div className="sm:col-span-2">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-faint">{feats.length ? "Other customizations" : "Customizations"}</span>
                    <button type="button" onClick={() => upd(l.key, { customizations: [...l.customizations, ""] })} className="rounded bg-brand px-2 py-0.5 text-xs font-semibold text-white">+ Add</button>
                  </div>
                  {l.customizations.map((cz, ci) => feats.some((f) => cz.startsWith(`${f.name}: `)) ? null : (
                    <div key={ci} className="mb-2 flex gap-2">
                      <input value={cz} placeholder="e.g. Boat neck, back zip" onChange={(e) => upd(l.key, { customizations: l.customizations.map((x, j) => (j === ci ? e.target.value : x)) })} className={inputCls} />
                      <button type="button" aria-label="Remove" onClick={() => upd(l.key, { customizations: l.customizations.filter((_, j) => j !== ci) })} className="px-2 text-faint hover:text-brand">×</button>
                    </div>
                  ))}
                </div>
              </div>
            </details>
          </Card>
        );
      })}

      {picking !== null && (() => {
        const pl = lines.find((x) => x.key === picking);
        return pl ? <MeasurePicker chosen={Object.keys(pl.measurements)} onDone={(n) => applyPick(pl, n)} onClose={() => setPicking(null)} /> : null;
      })()}
      <button type="button" onClick={() => setLines((ls) => [...ls, blank(Math.max(0, ...ls.map((x) => x.key)) + 1)])} className="w-full rounded-xl border-2 border-dashed border-brand/60 py-3 text-sm font-bold text-brand hover:bg-brand/5">
        + Add another item
      </button>

      <Card>
        <h2 className="mb-3 text-lg font-bold">Order notes</h2>
        <textarea value={c.notes} onChange={(e) => setC({ ...c, notes: e.target.value })} rows={2} placeholder="Anything about the whole order" className={inputCls} />
        {openRef && <p className="mt-3 text-sm text-muted">Saved on this phone. <button type="button" onClick={later} className="font-semibold text-brand">Finish later and start another customer</button></p>}
      </Card>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur lg:left-56">
        {msg && <p role="alert" className="mx-auto max-w-3xl px-4 pt-2 text-sm font-semibold text-brand">{msg}</p>}
        <div className="mx-auto grid max-w-3xl grid-cols-2 items-end gap-x-3 gap-y-2 px-4 py-3 sm:flex sm:flex-wrap sm:gap-x-5">
          <div className="order-1 sm:order-none">
            <p className="text-[11px] font-bold uppercase text-faint">{lines.length} item{lines.length === 1 ? "" : "s"} · Total</p>
            <p className="text-xl font-extrabold leading-tight">₹{total.toLocaleString("en-IN")}</p>
          </div>
          <label className="order-3 text-[11px] font-bold uppercase text-faint sm:order-none">Advance (₹)
            <input type="number" min={0} max={total || undefined} inputMode="numeric" value={advance} onChange={(e) => setAdvance(e.target.value)} className="mt-0.5 block w-full rounded-lg border border-line px-2 py-1.5 sm:w-28 text-sm font-normal normal-case text-ink" />
          </label>
          <label className="order-4 text-[11px] font-bold uppercase text-faint sm:order-none">Paid by
            <select value={mode} onChange={(e) => setMode(e.target.value)} className="mt-0.5 block w-full rounded-lg border border-line px-2 py-1.5 text-sm font-normal normal-case text-ink sm:w-auto">
              {modes.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <div className="order-2 justify-self-end sm:order-none sm:ml-auto"><button className="btn-brand" disabled={busy || !hydrated}>{busy ? "Saving…" : "Create order"}</button></div>
        </div>
      </div>
    </form>
  );
}
