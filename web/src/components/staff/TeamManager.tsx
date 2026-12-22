import { db } from "@/lib/db";
import { addStaff, updateStaff } from "@/lib/staff/actions";
import { ROLES } from "@/lib/staff/shared";
import { Card, Field, inputCls, SubmitButton } from "@/components/admin/ui";

/** Add / edit staff accounts. Used by /staff/team (manager) and /admin/staff (website admin). */
export async function TeamManager({
  back,
  selfId,
  error,
  saved,
}: {
  back: "staff" | "admin";
  selfId: string | null;
  error?: string;
  saved?: string;
}) {
  const me = { id: selfId };
  const staff = await db.staff.findMany({
    select: { id: true, name: true, username: true, role: true, isActive: true },
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
  });
  const roleOptions = Object.entries(ROLES).map(([k, label]) => <option key={k} value={k}>{label}</option>);
  return (
    <div className="space-y-4">
      {saved && <p className="text-sm font-semibold text-green-700">Saved.</p>}
      {error && (
        <p className="text-sm font-semibold text-brand">
          {error === "taken" ? "That username is already used." : "Fill every box. Username 3+ letters, password 8+."}
        </p>
      )}
      <Card>
        <h1 className="mb-3 font-bold">Add an employee</h1>
        <form action={addStaff} className="grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="back" value={back} />
          <Field label="Name"><input name="name" required className={inputCls} /></Field>
          <Field label="Role"><select name="role" defaultValue="tailor" className={inputCls}>{roleOptions}</select></Field>
          <Field label="Username"><input name="username" required minLength={3} autoCapitalize="none" autoComplete="off" className={inputCls} /></Field>
          <Field label="Password" hint="At least 8 characters"><input name="password" type="password" required minLength={8} autoComplete="new-password" className={inputCls} /></Field>
          <div><SubmitButton>Add</SubmitButton></div>
        </form>
      </Card>
      {staff.map((s) => (
        <Card key={s.id} className={s.isActive ? "" : "opacity-60"}>
          <form action={updateStaff} className="grid gap-3 sm:grid-cols-3" key={`${s.role}-${s.isActive}`}>
            <input type="hidden" name="id" value={s.id} />
            <input type="hidden" name="back" value={back} />
            <p className="sm:col-span-3"><b>{s.name}</b> <span className="text-sm text-faint">({s.username}){s.id === me.id ? " — you" : ""}</span></p>
            <Field label="Role"><select name="role" defaultValue={s.role} className={inputCls}>{roleOptions}</select></Field>
            <Field label="New password" hint="Leave blank to keep"><input name="password" type="password" minLength={8} autoComplete="new-password" className={inputCls} /></Field>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input type="checkbox" name="isActive" defaultChecked={s.isActive} disabled={s.id === me.id} className="h-4 w-4" /> Can log in
            </label>
            <div><SubmitButton className="btn-outline !py-1.5 !text-[11px]">Save</SubmitButton></div>
          </form>
        </Card>
      ))}
    </div>
  );
}
