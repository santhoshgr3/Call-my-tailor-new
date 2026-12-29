"use client";

import { useEffect, useState } from "react";
import { CATALOG_BY_NAME, PICKER, type PickerSet } from "@/lib/staff/measure-catalog";
import { MeasureDiagram } from "./MeasureDiagram";

const BLANK = { female: "wFull|", male: "mTorso|" };

/** Pop-up with a picture for every measuring point; tick the ones needed, then "Add Measurements". */
export function MeasurePicker({ chosen, gender, onDone, onClose }: { chosen: string[]; gender?: string; onDone: (names: string[]) => void; onClose: () => void }) {
  const [set, setSet] = useState<PickerSet>(gender === "female" ? "female" : "male");
  const [pick, setPick] = useState<string[]>(chosen);
  const [q, setQ] = useState("");
  const [blank, setBlank] = useState(false);
  const [custom, setCustom] = useState("");
  const has = (n: string) => pick.some((p) => p.toLowerCase() === n.toLowerCase());
  const toggle = (n: string) => setPick((p) => (has(n) ? p.filter((x) => x.toLowerCase() !== n.toLowerCase()) : [...p, n]));
  const find = q.trim().toLowerCase();
  const match = (c: { name: string; label: string }) => !find || c.label.toLowerCase().includes(find) || c.name.toLowerCase().includes(find);
  const main = PICKER[set].main.filter(match);
  const more = PICKER[set].more.filter(match);
  const own = pick.filter((p) => !CATALOG_BY_NAME.has(p.toLowerCase()));
  const addOwn = () => {
    const n = custom.trim();
    if (n && !has(n)) setPick((p) => [...p, n]);
    setCustom("");
  };

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // the page behind must not scroll with the list
    return () => { document.removeEventListener("keydown", esc); document.body.style.overflow = before; };
  }, [onClose]);

  const tile = (key: string, label: string, picture: string, on: boolean, press: () => void, hint?: string) => (
    <button key={key} type="button" onClick={press} aria-pressed={on} title={hint} className="block text-center text-[15px] font-medium leading-snug text-ink">
      <span className={`relative block overflow-hidden border-2 bg-[#fff] ${on ? "border-ink" : "border-[#8d9096]"}`}>
        <MeasureDiagram picture={picture} className="aspect-square w-full" />
        <span className={`absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-[3px] border-2 text-sm font-bold text-white ${on ? "border-ink bg-ink" : "border-[#8d9096] bg-white/60"}`}>{on ? "✓" : ""}</span>
      </span>
      <span className="mt-1.5 block">{label}</span>
    </button>
  );
  const grid = "grid grid-cols-2 gap-x-7 gap-y-5 px-3 sm:grid-cols-4 sm:gap-x-5";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Choose measurements" onClick={(e) => e.stopPropagation()} className="glass-pop flex h-[88dvh] w-full max-w-sm flex-col rounded-2xl p-5 sm:max-w-2xl">
        <div className="mb-3 flex items-center gap-3">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search measurement" aria-label="Search measurement" className="w-full rounded-md border-2 border-[#8d9096] bg-white px-3 py-2.5 text-base outline-none focus:border-ink" />
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-1 shrink-0 p-1 text-ink">
            <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" aria-hidden="true"><path d="M4 4l16 16M20 4L4 20" /></svg>
          </button>
        </div>
        <div className="mb-4 grid grid-cols-2 gap-1 rounded-full bg-slate-900/5 p-1" role="radiogroup" aria-label="Measurements for">
          {([["male", "Men"], ["female", "Women"]] as const).map(([k, label]) => (
            <button key={k} type="button" role="radio" aria-checked={set === k} onClick={() => setSet(k)} className={`rounded-full py-1.5 text-sm font-semibold ${set === k ? "bg-ink text-white" : "text-muted"}`}>{label}</button>
          ))}
        </div>
        <div key={set} className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3">
          <div className={grid}>
            {main.map((c) => tile(c.name, c.label, c.picture, has(c.name), () => toggle(c.name), c.hint))}
            {!find && tile("_blank", "Blank", BLANK[set], blank || own.length > 0, () => setBlank(!blank), "Your own measurement")}
          </div>
          {(blank || own.length > 0 || (find !== "" && !main.length && !more.length)) && (
            <div className="mx-3 mt-4 rounded-xl border border-line bg-white p-3">
              <p className="mb-2 text-sm font-semibold">Your own measurement</p>
              <div className="flex gap-2">
                <input value={custom} onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addOwn(); } }} placeholder="e.g. Pallu length" aria-label="Name of your own measurement" maxLength={40} className="w-full rounded border border-line px-3 py-2 text-sm outline-none focus:border-brand" />
                <button type="button" onClick={addOwn} className="btn-outline !py-1.5 !text-xs">Add</button>
              </div>
              {own.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{own.map((x) => <button key={x} type="button" onClick={() => toggle(x)} aria-label={`Remove ${x}`} className="rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white">{x} ×</button>)}</div>}
            </div>
          )}
          {more.length > 0 && (
            <>
              <p className="mx-3 mb-3 mt-7 border-t border-line pt-4 text-sm font-semibold text-muted">More measurements</p>
              <div className={grid}>{more.map((c) => tile(c.name, c.label, c.picture, has(c.name), () => toggle(c.name), c.hint))}</div>
            </>
          )}
        </div>
        <button type="button" onClick={() => { const n = custom.trim(); onDone(n && !has(n) ? [...pick, n] : pick); }} className="mx-auto mt-3 w-full max-w-xs rounded-full bg-ink py-3.5 text-lg font-semibold text-white">Add Measurements{pick.length ? ` (${pick.length})` : ""}</button>
      </div>
    </div>
  );
}
