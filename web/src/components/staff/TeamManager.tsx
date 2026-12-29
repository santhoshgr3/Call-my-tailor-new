import Link from "next/link";
import { db } from "@/lib/db";
import { addStaff, updateStaff } from "@/lib/staff/actions";
import { USER_TYPES, type UserType } from "@/lib/staff/shared";
import { getShop } from "@/lib/staff/data";
import { getRoles, rolesOf } from "@/lib/staff/roles";
import { EmployeeForm } from "./EmployeeForm";
import { RoleList } from "./RoleEditor";
import { Pill, Tabs } from "./ui";

/** Employees and their work roles. Used by /staff/employees (manager) and /admin/staff (website admin). */
export async function TeamManager({ back, selfId, saved, created, tab }: { back: "staff" | "admin"; selfId: string | null; saved?: string; created?: string; tab?: string }) {
  const [staff, roles, shop] = await Promise.all([
    db.staff.findMany({ select: { id: true, name: true, username: true, phone: true, role: true, workRoleId: true, extraRoles: true, isActive: true }, orderBy: [{ isActive: "desc" }, { name: "asc" }] }),
    getRoles(),
    getShop(),
  ]);
  const base = back === "staff" ? "/staff/employees" : "/admin/staff";
  const people = staff.map((s) => ({ ...s, has: rolesOf(s, roles) }));
  const view = tab === "roles" ? "roles" : "people";
  return (
    <div className="space-y-4">
      <Tabs tabs={[["people", `People (${staff.length})`], ["roles", `Work roles (${roles.length})`]]} active={view} hrefFor={(k) => `${base}?tab=${k}`} />
      {created ? (
        <p role="status" className="rounded-xl border border-green-300 bg-green-50 p-4 text-sm font-semibold text-green-800">
          Account created. They log in with username <b className="font-mono">{created}</b> and the password you just typed.
        </p>
      ) : saved ? <p role="status" className="text-sm font-semibold text-green-700">Saved.</p> : null}

      {view === "roles" ? (
        <RoleList allSteps={shop.tasks} roles={roles.map((r) => ({ ...r, people: people.filter((p) => p.has.some((x) => x.id === r.id)).map((p) => p.name) }))} />
      ) : (<>
        <details key={created ?? "add"} className="group rounded-xl border border-dashed border-brand bg-white p-4">
          <summary className="cursor-pointer list-none text-sm font-bold text-brand">+ Add an employee</summary>
          <div className="mt-4"><EmployeeForm action={addStaff} roles={roles} allSteps={shop.tasks} back={back} /></div>
        </details>
        {people.map((s) => (
          <details key={`${s.id}-${s.role}-${s.isActive}-${s.workRoleId}-${s.extraRoles}`} className="rounded-xl border border-line bg-white p-4">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-3">
              <span className={`min-w-0 ${s.isActive ? "" : "opacity-60"}`}>
                <b>{s.name}</b>{s.id === selfId && <span className="text-sm text-faint"> (you)</span>}
                <span className="mt-1 flex flex-wrap gap-1">
                  <Pill tone="bg-sky-100 text-sky-700">{USER_TYPES[s.role as UserType] ?? s.role}</Pill>
                  {s.has.map((r) => <Pill key={r.id}>{r.name}</Pill>)}
                  {!s.isActive && <Pill tone="bg-red-100 text-red-700">Can&apos;t log in</Pill>}
                </span>
                <span className="mt-1 block text-xs text-faint">Username {s.username}{s.phone ? ` · ${s.phone}` : ""}</span>
              </span>
              <span className="shrink-0 text-sm font-semibold text-brand">Edit</span>
            </summary>
            <div className="mt-4 border-t border-line pt-4">
              {back === "staff" && <Link href={`/staff/employees/${s.id}`} className="mb-3 inline-block text-sm font-semibold text-brand">Personal details and pay →</Link>}
              <EmployeeForm action={updateStaff} roles={roles} allSteps={shop.tasks} back={back} isSelf={s.id === selfId} person={{ id: s.id, name: s.name, username: s.username, phone: s.phone ?? "", role: s.role, roleIds: s.has.map((r) => r.id), isActive: s.isActive }} />
            </div>
          </details>
        ))}
      </>)}
    </div>
  );
}
