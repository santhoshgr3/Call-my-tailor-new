import Link from "next/link";
import { measureLabel } from "@/lib/staff/measure-catalog";

export function Tile({ label, value, sub, tone = "" }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: string }) {
  return (
    <div className={`rounded-xl border border-line bg-white p-4 ${tone}`}>
      <p className="text-xs font-semibold text-faint">{label}</p>
      <p className="mt-1 text-2xl font-bold text-ink">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-faint">{sub}</p>}
    </div>
  );
}

/** Notes written next to single measurements, e.g. "Chest: keep loose". */
export function MeasureNotes({ notes }: { notes: Record<string, string> }) {
  const list = Object.entries(notes);
  if (!list.length) return null;
  return (
    <div className="mt-3 rounded border border-amber-300 bg-amber-50 p-2 text-sm">
      <b>Measurement notes</b>
      <ul>{list.map(([k, v]) => <li key={k}><b>{measureLabel(k)}:</b> {v}</li>)}</ul>
    </div>
  );
}

export function Pill({ children, tone = "bg-slate-100 text-slate-600" }: { children: React.ReactNode; tone?: string }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold ${tone}`}>{children}</span>;
}

/** Row of link tabs; `active` is compared with each tab's key. */
export function Tabs({ tabs, active, hrefFor }: { tabs: [string, string][]; active: string; hrefFor: (k: string) => string }) {
  return (
    <div className="flex gap-1 overflow-x-auto pb-1">
      {tabs.map(([k, label]) => (
        <Link key={k} href={hrefFor(k)} className={`whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold ${active === k ? "border-brand bg-brand text-white" : "border-line bg-white text-muted hover:border-brand"}`}>
          {label}
        </Link>
      ))}
    </div>
  );
}

export const STATUS_TONE: Record<string, string> = {
  new: "bg-violet-100 text-violet-700",
  current: "bg-blue-100 text-blue-700",
  ready: "bg-green-100 text-green-700",
  out: "bg-amber-100 text-amber-700",
  delivered: "bg-slate-200 text-slate-700",
  cancelled: "bg-red-100 text-red-700",
};

export function Notice({ error, saved, errors = {} }: { error?: string; saved?: string; errors?: Record<string, string> }) {
  if (saved) return <p className="mb-3 text-sm font-semibold text-green-700">Saved.</p>;
  if (error) return <p className="mb-3 text-sm font-semibold text-brand">{errors[error] ?? "Something was missing. Please check and try again."}</p>;
  return null;
}

/** Result of "Assign automatically": value is "given-total". */
export function Given({ value }: { value?: string }) {
  const m = /^(\d+)-(\d+)$/.exec(value ?? "");
  if (!m) return null;
  const [given, total] = [Number(m[1]), Number(m[2])];
  return <p role="status" className="rounded-xl border border-green-300 bg-green-50 p-3 text-sm font-semibold text-green-800">{given} step{given === 1 ? "" : "s"} assigned.{total > given ? ` ${total - given} left over, because no work role covers ${total - given === 1 ? "it" : "them"}.` : ""}</p>;
}
