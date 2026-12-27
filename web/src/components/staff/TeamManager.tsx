import Link from "next/link";
import { db } from "@/lib/db";
import { addStaff, updateStaff } from "@/lib/staff/actions";
import { USER_TYPES } from "@/lib/staff/shared";
import { Card, Field, inputCls, SubmitButton } from "@/components/admin/ui";

/** Add / edit staff accounts. Used by /staff/employees (manager) and /admin/staff (website admin). */
export async function TeamManager({ back, selfId, error, saved, created }: { back: "staff" | "admin"; selfId: string | null; error?: string; saved?: string; created?: string }) {
  const [staff, roles] = await Promise.all([
    db.staff.findMany({ select: { id: true, name: true, username: true, phone: true, role: true, workRoleId: true, isActive: true }, orderBy: [{ isActive: "desc" }, { name: "asc" }] }),
    db.workRole.findMany({ orderBy: { name: "asc" } }),
  ]);
  const types = Object.entries(USER_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>);
  const roleOpts = [<option key="" value="">— none —</option>, ...roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)];
  return (
    <div className="space-y-4">
      {created ? (
        <p className="rounded-lg bg-green-50 p-3 text-sm font-semibold text-green-800">
          Account created. They log in with username <b className="font-mono">{created}</b> and the password you just typed (username is always lowercase, no spaces).
        </p>
      ) : saved ? <p className="text-sm font-semibold text-green-700">Saved.</p> : null}
      {error && <p className="text-sm font-semibold text-brand">{error === "taken" ? "That username is already used." : "Fill every box. Username 3+ letters, password 8+."}</p>}
      <Card>
        <h2 className="mb-1 font-bold">Add an employee</h2>
        <p className="mb-3 text-xs text-faint"><b>Access</b> decides what they can open: Admin = everything including employees and settings; Front desk = orders, clients, billing, calendar; <b>Field staff</b> = visits given to them, taking orders on the phone, and only the orders they took themselves; Employee = only their own tasks. <b>Work role</b> (Cutting, Tailoring ...) decides which steps they can be given. Add work roles in Settings.</p>
        <form action={addStaff} className="grid gap-3 sm:grid-cols-3">
          <input type="hidden" name="back" value={back} />
          <Field label="Name"><input name="name" required className={inputCls} /></Field>
          <Field label="Mobile"><input name="phone" type="tel" className={inputCls} /></Field>
          <Field label="Access"><select name="role" defaultValue="employee" className={inputCls}>{types}</select></Field>
          <Field label="Work role"><select name="workRoleId" className={inputCls}>{roleOpts}</select></Field>
          <Field label="Username"><input name="username" required minLength={3} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="new-username" placeholder="e.g. ravi" className={inputCls} /></Field>
          <Field label="Password" hint="At least 8 characters"><input name="password" type="password" required minLength={8} autoComplete="new-password" className={inputCls} /></Field>
          <div><SubmitButton>Add</SubmitButton></div>
        </form>
      </Card>
      {staff.map((s) => (
        <Card key={s.id} className={s.isActive ? "" : "opacity-60"}>
          <form action={updateStaff} className="grid gap-3 sm:grid-cols-3" key={`${s.role}-${s.isActive}-${s.workRoleId}`}>
            <input type="hidden" name="id" value={s.id} />
            <input type="hidden" name="back" value={back} />
            <p className="sm:col-span-3"><span className="text-sm text-faint">Username: {s.username}{s.id === selfId ? " — you" : ""}</span>{back === "staff" && <Link href={`/staff/employees/${s.id}`} className="ml-3 text-sm font-semibold text-brand">Details &amp; pay →</Link>}</p>
            <Field label="Name"><input name="name" defaultValue={s.name} required className={inputCls} /></Field>
            <Field label="Mobile"><input name="phone" type="tel" defaultValue={s.phone ?? ""} className={inputCls} /></Field>
            <Field label="Access"><select name="role" defaultValue={s.role} className={inputCls}>{types}</select></Field>
            <Field label="Work role"><select name="workRoleId" defaultValue={s.workRoleId ?? ""} className={inputCls}>{roleOpts}</select></Field>
            <Field label="New password" hint="Leave blank to keep"><input name="password" type="password" minLength={8} autoComplete="new-password" className={inputCls} /></Field>
            <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={s.isActive} disabled={s.id === selfId} className="h-4 w-4" /> Can log in</label>
            <div><SubmitButton className="btn-outline !py-1.5 !text-[11px]">Save</SubmitButton></div>
          </form>
        </Card>
      ))}
    </div>
  );
}
