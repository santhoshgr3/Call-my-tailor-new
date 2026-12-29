"use client";

import { useState } from "react";
import { inputCls } from "@/components/admin/ui";
import { measureLabel } from "@/lib/staff/measure-catalog";

/** One measuring point: the number, and a note button for anything the tailor should know about it. */
export function MeasureBox({ name, hint, unit, value, bad, note, onValue, onNote }: {
  name: string; hint?: string; unit: string; value: string; bad: boolean; note: string; onValue: (v: string) => void; onNote: (v: string) => void;
}) {
  const label = measureLabel(name);
  const [open, setOpen] = useState(false);
  const show = open || note !== "";
  return (
    <div className="text-xs font-semibold text-muted">
      <div className="flex items-center justify-between gap-1">
        <span className="min-w-0">{label}</span>
        <button
          type="button"
          aria-label={`Note for ${label}`}
          aria-expanded={show}
          onClick={() => setOpen(!open)}
          className={`-my-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${note ? "bg-brand text-white" : "text-brand hover:bg-brand/10"}`}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9M16.500 3.500a2.100 2.100 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
        </button>
      </div>
      <input value={value} onChange={(e) => onValue(e.target.value)} aria-label={label} inputMode="decimal" placeholder={unit} aria-invalid={bad} className={`${inputCls} mt-1 ${bad ? "!border-red-500" : ""}`} />
      {show && (
        <input value={note} onChange={(e) => onNote(e.target.value)} autoFocus={open} maxLength={120} aria-label={`Note text for ${label}`} placeholder="Note, e.g. keep loose" className={`${inputCls} mt-1 !border-amber-300 !bg-amber-50 font-normal`} />
      )}
      {hint && <span className="mt-0.5 block text-[10px] font-normal leading-tight text-faint">{hint}</span>}
    </div>
  );
}
