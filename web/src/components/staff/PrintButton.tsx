"use client";

export function PrintButton({ label = "Print / Save as PDF" }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="btn-outline !py-1.5 !text-[11px] print:hidden">
      {label}
    </button>
  );
}
