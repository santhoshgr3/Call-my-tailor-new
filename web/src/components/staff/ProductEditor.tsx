"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Field, inputCls } from "@/components/admin/ui";
import { measureGroup, measureLabel, stylesToText, type StyleFeature } from "@/lib/staff/shared";
import { MEASURE_GROUPS } from "@/lib/staff/measure-catalog";
import { MeasurePicker } from "./MeasurePicker";

export type ProductData = {
  id?: string;
  name: string;
  gender: string;
  price: number;
  leadDays: number;
  isActive: boolean;
  measurements: string[];
  styles: StyleFeature[];
  steps: { name: string; rate: number }[];
};

function Save({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return <button className="btn-brand" disabled={pending}>{pending ? "Saving…" : label}</button>;
}

const SUGGEST = ["Collar", "Cuff", "Pocket", "Neck", "Sleeve", "Buttons", "Lining", "Back", "Bottom", "Length"];

function Section({ n, title, hint, children }: { n: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-3 flex items-start gap-3">
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">{n}</span>
        <div>
          <h2 className="font-bold leading-tight">{title}</h2>
          {hint && <p className="text-xs text-faint">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

export function ProductEditor({ init, allTasks, action }: { init: ProductData; allTasks: string[]; action: (fd: FormData) => void | Promise<void> }) {
  const [gender, setGender] = useState(init.gender);
  const [meas, setMeas] = useState(init.measurements);
  const [styles, setStyles] = useState<StyleFeature[]>(init.styles);
  const [picking, setPicking] = useState(false);
  const [draft, setDraft] = useState<Record<number, string>>({});

  const setFeat = (i: number, patch: Partial<StyleFeature>) => setStyles((s) => s.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  const addOption = (i: number) => {
    const v = (draft[i] ?? "").trim().slice(0, 40);
    if (!v) return;
    if (!styles[i].options.some((o) => o.toLowerCase() === v.toLowerCase())) setFeat(i, { options: [...styles[i].options, v] });
    setDraft((d) => ({ ...d, [i]: "" }));
  };
  const usable = styles.filter((f) => f.name.trim() && f.options.length);

  return (
    <form action={action} className="space-y-4">
      {init.id && <input type="hidden" name="id" value={init.id} />}
      <input type="hidden" name="gender" value={gender} />
      <input type="hidden" name="styles" value={stylesToText(usable.map((f) => ({ name: f.name.trim().replace(/[:\n]/g, " "), options: f.options.map((o) => o.replace(/[,\n]/g, " ")) })))} />
      {meas.map((m) => <input key={m} type="hidden" name="measurements" value={m} />)}

      <Section n={1} title="Product details">
        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Product name *" className="sm:col-span-2"><input name="name" defaultValue={init.name} required placeholder="e.g. Shirt, 2 piece suit, Blouse" className={inputCls} /></Field>
          <Field label="Default price (₹)"><input name="price" type="number" min={0} inputMode="numeric" defaultValue={init.price || ""} placeholder="0" className={inputCls} /></Field>
          <Field label="Ready in (days)" hint="Fills the delivery date"><input name="leadDays" type="number" min={0} inputMode="numeric" defaultValue={init.leadDays} className={inputCls} /></Field>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
          <div>
            <p className="mb-1 text-xs font-bold uppercase text-faint">For</p>
            <div className="flex gap-1" role="radiogroup" aria-label="Gender">
              {[["male", "Men"], ["female", "Women"], ["unisex", "Both"]].map(([k, label]) => (
                <button key={k} type="button" role="radio" aria-checked={gender === k} onClick={() => setGender(k)} className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${gender === k ? "border-brand bg-brand text-white" : "border-line bg-white text-muted"}`}>{label}</button>
              ))}
            </div>
          </div>
          {init.id && <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" name="isActive" defaultChecked={init.isActive} className="h-4 w-4" /> Show in the order form</label>}
        </div>
      </Section>

      <Section n={2} title="Measurements" hint="The points taken for this product. They appear as boxes on every order.">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setPicking(true)} className="rounded-full bg-brand px-4 py-1.5 text-sm font-bold text-white">＋ Choose measurements</button>
          <span className="text-xs text-faint">{meas.length} selected</span>
        </div>
        {meas.length === 0 && <p className="text-sm text-muted">None chosen yet. Press <b>Choose measurements</b> to pick them with pictures.</p>}
        {MEASURE_GROUPS.map((g) => {
          const names = meas.filter((m) => measureGroup(m) === g);
          if (!names.length) return null;
          return (
            <div key={g} className="mb-2">
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-brand">{g}</p>
              <div className="flex flex-wrap gap-1.5">
                {names.map((m) => (
                  <span key={m} className="inline-flex items-center gap-1 rounded-full border border-line bg-soft px-3 py-1 text-xs font-semibold">
                    {measureLabel(m)}
                    <button type="button" aria-label={`Remove ${measureLabel(m)}`} onClick={() => setMeas((x) => x.filter((y) => y !== m))} className="text-faint hover:text-brand">×</button>
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </Section>

      <Section n={3} title="Style options" hint="Choices the customer makes, like collar type or pockets. Staff tap them on the order.">
        <div className="space-y-3">
          {styles.map((f, i) => (
            <div key={i} className="rounded-xl border border-line bg-soft/40 p-3">
              <div className="flex items-center gap-2">
                <input value={f.name} onChange={(e) => setFeat(i, { name: e.target.value.slice(0, 40) })} placeholder="Name, e.g. Collar" aria-label="Style name" className={`${inputCls} font-semibold`} />
                <button type="button" onClick={() => setStyles((s) => s.filter((_, j) => j !== i))} className="shrink-0 rounded border border-red-300 px-2 py-1.5 text-xs font-semibold text-red-600">Remove</button>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {f.options.map((o) => (
                  <span key={o} className="inline-flex items-center gap-1 rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold">
                    {o}
                    <button type="button" aria-label={`Remove ${o}`} onClick={() => setFeat(i, { options: f.options.filter((x) => x !== o) })} className="text-faint hover:text-brand">×</button>
                  </span>
                ))}
                <input
                  value={draft[i] ?? ""}
                  onChange={(e) => setDraft((d) => ({ ...d, [i]: e.target.value }))}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addOption(i); } }}
                  onBlur={() => addOption(i)}
                  placeholder="Type an option, press Enter"
                  aria-label={`Add an option to ${f.name || "this style"}`}
                  className="min-w-[11rem] flex-1 rounded-full border border-dashed border-line bg-white px-3 py-1 text-xs"
                />
              </div>
            </div>
          ))}
          {styles.length === 0 && <p className="text-sm text-muted">No style options yet.</p>}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setStyles((s) => [...s, { name: "", options: [] }])} className="rounded-full border border-brand px-4 py-1.5 text-sm font-bold text-brand">＋ Add style option</button>
            {styles.length === 0 && SUGGEST.slice(0, 5).map((s) => (
              <button key={s} type="button" onClick={() => setStyles((x) => [...x, { name: s, options: [] }])} className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-muted hover:border-brand hover:text-brand">{s}</button>
            ))}
          </div>
        </div>
      </Section>

      <Section n={4} title="Work steps and pay" hint="The steps in order, and what the worker is paid per piece for each.">
        <div className="grid gap-2 sm:grid-cols-2">
          {allTasks.map((s) => (
            <div key={s} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm">
              <label className="flex flex-1 items-center gap-2 font-semibold"><input type="checkbox" name="tasks" value={s} defaultChecked={init.steps.some((x) => x.name === s)} className="h-4 w-4" />{s}</label>
              <input name={`rate_${s}`} type="number" min={0} inputMode="numeric" placeholder="₹ per piece" defaultValue={init.steps.find((x) => x.name === s)?.rate || ""} aria-label={`Pay for ${s}`} className="w-28 rounded border border-line px-2 py-1 text-xs" />
            </div>
          ))}
        </div>
      </Section>

      <div className="sticky bottom-0 -mx-1 flex items-center justify-end gap-3 glass-bar border-t px-1 py-3">
        <Save label={init.id ? "Save product" : "Add product"} />
      </div>

      {picking && <MeasurePicker chosen={meas} gender={gender} onDone={(n) => { setMeas(n); setPicking(false); }} onClose={() => setPicking(false)} />}
    </form>
  );
}
