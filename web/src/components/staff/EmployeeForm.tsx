"use client";

import { useState, useTransition } from "react";
import { Field, inputCls } from "@/components/admin/ui";
import { ACCESS_HELP, USER_TYPES, type UserType } from "@/lib/staff/shared";
import { RoleEditor, type RoleData } from "./RoleEditor";

export type Person = { id: string; name: string; username: string; phone: string; role: string; roleIds: string[]; isActive: boolean };

/** Add or edit one login. What was typed stays on the screen when something has to be corrected. */
export function EmployeeForm({ person, roles, allSteps, back, isSelf, action }: { person?: Person; roles: RoleData[]; allSteps: string[]; back: string; isSelf?: boolean; action: (fd: FormData) => Promise<{ error: string } | void> }) {
  const [access, setAccess] = useState(person?.role ?? "employee");
  const [chosen, setChosen] = useState(person?.roleIds ?? []);
  const [added, setAdded] = useState<RoleData[]>([]);
  const [making, setMaking] = useState(false);
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const all = [...roles, ...added.filter((a) => !roles.some((r) => r.id === a.id))];
  const steps = [...new Set([...allSteps, ...added.flatMap((a) => a.steps)])];

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setError("");
        start(async () => { const r = await action(fd); if (r?.error) setError(r.error); });
      }}
    >
      <input type="hidden" name="back" value={back} />
      {person && <input type="hidden" name="id" value={person.id} />}
      <input type="hidden" name="role" value={access} />
      {chosen.map((id) => <input key={id} type="hidden" name="roles" value={id} />)}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name *"><input name="name" defaultValue={person?.name} required maxLength={80} className={inputCls} /></Field>
        <Field label="Mobile"><input name="phone" type="tel" inputMode="tel" defaultValue={person?.phone} className={inputCls} /></Field>
      </div>

      <div>
        <p className="mb-1 text-xs font-bold uppercase text-faint">Work roles</p>
        <div className="flex flex-wrap gap-1.5">
          {all.map((r) => {
            const on = chosen.includes(r.id);
            return <button key={r.id} type="button" aria-pressed={on} title={r.steps.join(", ")} onClick={() => setChosen((x) => (on ? x.filter((y) => y !== r.id) : [...x, r.id]))} className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${on ? "border-brand bg-brand text-white" : "border-line bg-white text-muted"}`}>{on ? "✓ " : ""}{r.name}</button>;
          })}
          {!making && <button type="button" onClick={() => setMaking(true)} className="rounded-full border border-dashed border-brand px-3 py-1.5 text-sm font-semibold text-brand">+ New work role</button>}
        </div>
        <p className="mt-1 text-xs text-faint">Tap one or more. They decide which work can be given to this person.</p>
        {making && <div className="mt-2"><RoleEditor allSteps={steps} onCancel={() => setMaking(false)} onDone={(r) => { setAdded((a) => [...a, r]); setChosen((c) => [...c, r.id]); setMaking(false); }} /></div>}
      </div>

      <div>
        <p className="mb-1 text-xs font-bold uppercase text-faint">What they can open in the app</p>
        <div role="radiogroup" aria-label="Access" className="grid gap-2 sm:grid-cols-2">
          {(Object.keys(USER_TYPES) as UserType[]).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={access === k} disabled={isSelf} onClick={() => setAccess(k)} className={`rounded-xl border p-3 text-left disabled:opacity-60 ${access === k ? "border-brand bg-brand/5 ring-1 ring-brand" : "border-line bg-white"}`}>
              <b className="block text-sm">{USER_TYPES[k]}</b><span className="text-xs text-muted">{ACCESS_HELP[k]}</span>
            </button>
          ))}
        </div>
        {isSelf && <p className="mt-1 text-xs text-faint">This is you, so your own access can&apos;t be changed here.</p>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {!person && <Field label="Username *" hint="They log in with this. Small letters, no spaces."><input name="username" required minLength={3} maxLength={40} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" placeholder="e.g. ravi" className={inputCls} /></Field>}
        <Field label={person ? "New password" : "Password *"} hint={person ? "Leave empty to keep the old one" : "At least 8 characters"}>
          <span className="flex gap-2">
            <input name="password" type={show ? "text" : "password"} required={!person} minLength={8} autoComplete="new-password" className={inputCls} />
            <button type="button" onClick={() => setShow(!show)} className="shrink-0 text-xs font-semibold text-brand">{show ? "Hide" : "Show"}</button>
          </span>
        </Field>
        {person && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={person.isActive} disabled={isSelf} className="h-4 w-4" /> Can log in</label>}
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
      <button className="btn-brand" disabled={busy || making}>{busy ? "Saving…" : person ? "Save" : "Add employee"}</button>
      {making && <p className="text-xs text-faint">Save or cancel the new work role first.</p>}
    </form>
  );
}
