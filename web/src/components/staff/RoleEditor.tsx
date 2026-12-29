"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { inputCls } from "@/components/admin/ui";
import { removeRole, saveRole } from "@/lib/staff/role-actions";

export type RoleData = { id: string; name: string; steps: string[] };

/** Name + tappable steps. Not a <form>, so it can sit inside the employee form. */
export function RoleEditor({ role, allSteps, onDone, onCancel }: { role?: RoleData; allSteps: string[]; onDone: (r: RoleData) => void; onCancel: () => void }) {
  const [name, setName] = useState(role?.name ?? "");
  const [steps, setSteps] = useState(role?.steps ?? []);
  const [mine, setMine] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const list = [...new Set([...allSteps, ...steps, ...mine])];

  const withTyped = (now: string[]) => {
    const v = typed.replace(/[\n,]/g, " ").trim().slice(0, 40);
    if (!v) return now;
    const known = list.find((x) => x.toLowerCase() === v.toLowerCase()) ?? v;
    if (!list.includes(known)) setMine((m) => [...m, known]);
    setTyped("");
    return now.includes(known) ? now : [...now, known];
  };
  const save = () => {
    const all = withTyped(steps);
    setSteps(all);
    setError("");
    start(async () => {
      const r = await saveRole({ id: role?.id, name, steps: all });
      if ("error" in r) setError(r.error);
      else onDone(r.role);
    });
  };

  return (
    <div className="space-y-3 rounded-xl border border-brand/40 bg-soft/50 p-3" onKeyDown={(e) => { if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault(); }}>
      <label className="block text-xs font-bold uppercase text-faint">Work role name
        <input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") save(); }} maxLength={60} autoFocus placeholder="e.g. Cutting master, Ironing, Delivery boy" className={`${inputCls} mt-1 font-normal normal-case text-ink`} />
      </label>
      <div>
        <p className="mb-1 text-xs font-bold uppercase text-faint">Work they can do</p>
        <div className="flex flex-wrap gap-1.5">
          {list.map((s) => {
            const on = steps.includes(s);
            return <button key={s} type="button" aria-pressed={on} onClick={() => setSteps((x) => (on ? x.filter((y) => y !== s) : [...x, s]))} className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${on ? "border-brand bg-brand text-white" : "border-line bg-white text-muted"}`}>{on ? "✓ " : ""}{s}</button>;
          })}
        </div>
        <div className="mt-2 flex max-w-sm gap-2">
          <input value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") setSteps(withTyped); }} maxLength={40} placeholder="Another kind of work, e.g. Ironing" aria-label="Add another work step" className={inputCls} />
          <button type="button" onClick={() => setSteps(withTyped(steps))} className="btn-outline !px-3 !py-1.5 !text-[12px]">Add</button>
        </div>
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-brand">{error}</p>}
      <div className="flex items-center gap-3">
        <button type="button" onClick={save} disabled={busy} className="btn-brand !px-4 !py-2 !text-[12px]">{busy ? "Saving…" : role ? "Save role" : "Add role"}</button>
        <button type="button" onClick={onCancel} className="text-sm font-semibold text-muted">Cancel</button>
      </div>
    </div>
  );
}

/** The "Work roles" tab: every role, who has it, add / change / delete. */
export function RoleList({ roles, allSteps }: { roles: (RoleData & { people: string[] })[]; allSteps: string[] }) {
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, start] = useTransition();
  const done = (r: RoleData) => { setOpen(null); setNote(`${r.name} saved.`); router.refresh(); };
  const del = (r: RoleData & { people: string[] }) => {
    if (!window.confirm(`Delete the work role “${r.name}”?${r.people.length ? ` ${r.people.join(", ")} will lose it.` : ""}`)) return;
    start(async () => { const x = await removeRole(r.id); setNote(x.error ?? `${r.name} deleted.`); router.refresh(); });
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-muted">A work role says which work a person can be given. Make as many as you like. One person can have several.</p>
        {open !== "new" && <button type="button" onClick={() => { setOpen("new"); setNote(""); }} className="btn-brand !py-2 !text-[12px]">+ Add work role</button>}
      </div>
      {note && <p role="status" className="text-sm font-semibold text-green-700">{note}</p>}
      {open === "new" && <RoleEditor allSteps={allSteps} onDone={done} onCancel={() => setOpen(null)} />}
      {!roles.length && open !== "new" && <p className="rounded-xl border border-dashed border-line bg-white p-8 text-center text-sm text-faint">No work roles yet.</p>}
      <ul className="space-y-2">
        {roles.map((r) => (
          <li key={r.id}>
            {open === r.id ? <RoleEditor role={r} allSteps={allSteps} onDone={done} onCancel={() => setOpen(null)} /> : (
              <div className="flex items-start justify-between gap-3 rounded-xl border border-line bg-white p-4">
                <div className="min-w-0">
                  <b>{r.name}</b>
                  <div className="mt-1 flex flex-wrap gap-1">{r.steps.map((s) => <span key={s} className="rounded-full bg-soft px-2.5 py-0.5 text-xs font-semibold text-muted">{s}</span>)}{!r.steps.length && <span className="text-xs text-faint">No work steps chosen</span>}</div>
                  <p className="mt-1.5 text-xs text-faint">{r.people.length ? r.people.join(", ") : "Nobody has this role yet"}</p>
                </div>
                <div className="flex shrink-0 gap-3 text-sm font-semibold">
                  <button type="button" onClick={() => { setOpen(r.id); setNote(""); }} className="text-brand">Edit</button>
                  <button type="button" disabled={busy} onClick={() => del(r)} className="text-faint hover:text-brand">Delete</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
