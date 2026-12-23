"use client";

import { useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import { Card, Field, inputCls } from "@/components/admin/ui";

export type TypeOpt = { id: string; name: string; gender: string; price: number; measurements: string[] };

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
};

const blank = (key: number): Line => ({
  key, productTypeId: "", name: "", description: "", qty: "1", price: "", deliveryDate: "",
  isAlteration: false, hasReference: false, sourcingRequired: false, rush: false,
  customizations: [], notes: "", measurements: {},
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
  const [c, setC] = useState({ name: "", phone: "", address: "", reference: "", source: sources[0] ?? "", notes: "" });
  const [lines, setLines] = useState<Line[]>([blank(1)]);
  const [advance, setAdvance] = useState("");
  const [mode, setMode] = useState("cash");
  const [next, setNext] = useState(2);
  const byId = useMemo(() => new Map(types.map((t) => [t.id, t])), [types]);

  const upd = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const pick = (key: number, id: string) => {
    const t = byId.get(id);
    upd(key, t ? { productTypeId: id, name: t.name, price: String(t.price || ""), measurements: Object.fromEntries(t.measurements.map((m) => [m, ""])) } : { productTypeId: "", measurements: {} });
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
          <Field label="Mobile number *" hint="10 digits"><input value={c.phone} onChange={(e) => setC({ ...c, phone: e.target.value })} required type="tel" inputMode="numeric" className={inputCls} /></Field>
          <Field label="Address"><input value={c.address} onChange={(e) => setC({ ...c, address: e.target.value })} className={inputCls} /></Field>
          <Field label="Order source">
            <select value={c.source} onChange={(e) => setC({ ...c, source: e.target.value })} className={inputCls}>
              {sources.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Reference (who referred)"><input value={c.reference} onChange={(e) => setC({ ...c, reference: e.target.value })} className={inputCls} /></Field>
        </div>
      </Card>

      {lines.map((l, i) => {
        const t = byId.get(l.productTypeId);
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
              <Field label="Price per piece (₹)"><input type="number" min={0} inputMode="numeric" value={l.price} onChange={(e) => upd(l.key, { price: e.target.value })} className={inputCls} /></Field>
              <Field label="Quantity"><input type="number" min={1} inputMode="numeric" value={l.qty} onChange={(e) => upd(l.key, { qty: e.target.value })} className={inputCls} /></Field>
            </div>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
              {flag(l, "isAlteration", "Alteration order")}
              {flag(l, "hasReference", "Reference garment available")}
              {flag(l, "sourcingRequired", "Sourcing required")}
              {flag(l, "rush", "Rush")}
            </div>
            {t && t.measurements.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-xs font-bold uppercase text-faint">Measurements (inches)</p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {t.measurements.map((m) => (
                    <label key={m} className="block text-xs font-semibold text-muted">
                      {m}
                      <input value={l.measurements[m] ?? ""} onChange={(e) => upd(l.key, { measurements: { ...l.measurements, [m]: e.target.value } })} inputMode="decimal" className={`${inputCls} mt-1`} />
                    </label>
                  ))}
                </div>
              </div>
            )}
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-faint">Customizations</span>
                  <button type="button" onClick={() => upd(l.key, { customizations: [...l.customizations, ""] })} className="rounded bg-brand px-2 py-0.5 text-xs font-semibold text-white">+ Add</button>
                </div>
                {l.customizations.map((cz, ci) => (
                  <div key={ci} className="mb-2 flex gap-2">
                    <input value={cz} placeholder="e.g. Boat neck, back zip" onChange={(e) => upd(l.key, { customizations: l.customizations.map((x, j) => (j === ci ? e.target.value : x)) })} className={inputCls} />
                    <button type="button" aria-label="Remove" onClick={() => upd(l.key, { customizations: l.customizations.filter((_, j) => j !== ci) })} className="px-2 text-faint hover:text-brand">×</button>
                  </div>
                ))}
              </div>
              <Field label="Notes / instructions"><textarea value={l.notes} onChange={(e) => upd(l.key, { notes: e.target.value })} rows={3} className={inputCls} /></Field>
            </div>
          </Card>
        );
      })}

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
