"use client";

import { useMemo, useState } from "react";
import { CATALOG, MEASURE_GROUPS } from "@/lib/staff/measure-catalog";
import { MeasureDiagram } from "./MeasureDiagram";

/** Pop-up with a picture for every measuring point; tick the ones needed, then "Add measurements". */
export function MeasurePicker({ chosen, onDone, onClose }: { chosen: string[]; onDone: (names: string[]) => void; onClose: () => void }) {
  const [pick, setPick] = useState<string[]>(chosen);
  const [q, setQ] = useState("");
  const [custom, setCustom] = useState("");
  const has = (n: string) => pick.some((p) => p.toLowerCase() === n.toLowerCase());
  const toggle = (n: string) => setPick((p) => (has(n) ? p.filter((x) => x.toLowerCase() !== n.toLowerCase()) : [...p, n]));
  const shown = useMemo(() => CATALOG.filter((c) => c.name.toLowerCase().includes(q.trim().toLowerCase())), [q]);
  const catNames = new Set(CATALOG.map((c) => c.name.toLowerCase()));
  const extras = pick.filter((p) => !catNames.has(p.toLowerCase()));

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Choose measurements" onClick={(e) => e.stopPropagation()} className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-t-2xl bg-white p-4 shadow-xl sm:rounded-2xl">
        <div className="mb-3 flex gap-2">
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search measurement" className="w-full rounded border border-line px-3 py-2 text-sm outline-none focus:border-brand" />
          <button type="button" onClick={onClose} aria-label="Close" className="px-3 text-2xl leading-none text-faint hover:text-brand">×</button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          {MEASURE_GROUPS.map((g) => {
            const items = shown.filter((c) => c.group === g);
            if (!items.length) return null;
            return (
              <div key={g} className="mb-4">
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-brand">{g}</p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {items.map((c) => (
                    <button key={c.name} type="button" onClick={() => toggle(c.name)} aria-pressed={has(c.name)} title={c.hint} className="text-left text-xs font-semibold">
                      <span className={`relative block overflow-hidden rounded border-2 ${has(c.name) ? "border-brand" : "border-line"}`}>
                        <MeasureDiagram item={c} className="aspect-square w-full" />
                        <span className={`absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded border text-[11px] text-white ${has(c.name) ? "border-brand bg-brand" : "border-line bg-white"}`}>{has(c.name) ? "✓" : ""}</span>
                      </span>
                      <span className="mt-1 block leading-tight">{c.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
          {q && !shown.length && <p className="py-6 text-center text-sm text-faint">Nothing matches. Add it as your own measurement below.</p>}
          <div className="mb-2 rounded-lg border border-dashed border-line p-3">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-brand">Your own measurement</p>
            <div className="flex gap-2">
              <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="e.g. Pallu length" maxLength={40} className="w-full rounded border border-line px-3 py-2 text-sm outline-none focus:border-brand" />
              <button type="button" onClick={() => { const n = custom.trim(); if (n && !has(n)) setPick((p) => [...p, n]); setCustom(""); }} className="btn-outline !py-1.5 !text-xs">Add</button>
            </div>
            {extras.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {extras.map((x) => <button key={x} type="button" onClick={() => toggle(x)} className="rounded-full bg-brand px-3 py-1 text-xs font-semibold text-white">{x} ×</button>)}
              </div>
            )}
          </div>
        </div>
        <button type="button" onClick={() => onDone(pick)} className="btn-brand mt-3 w-full !rounded-full !py-3">Add measurements ({pick.length})</button>
      </div>
    </div>
  );
}
