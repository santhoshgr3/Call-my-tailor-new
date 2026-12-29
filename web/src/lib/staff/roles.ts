import "server-only";
import { db } from "@/lib/db";
import { parseList } from "./shared";

export type Role = { id: string; name: string; steps: string[] };
type HasRoles = { workRoleId: string | null; extraRoles: string };

export async function getRoles(): Promise<Role[]> {
  return (await db.workRole.findMany({ orderBy: { name: "asc" } })).map((r) => ({ id: r.id, name: r.name, steps: parseList(r.tasks) }));
}

/** Every work role a person has, main one first. Ids of deleted roles are ignored. */
export function rolesOf(s: HasRoles, roles: Role[]): Role[] {
  const ids = [...new Set([s.workRoleId, ...parseList(s.extraRoles)])];
  return ids.map((id) => roles.find((r) => r.id === id)).filter((r): r is Role => !!r);
}
export const roleNames = (s: HasRoles, roles: Role[]) => rolesOf(s, roles).map((r) => r.name).join(", ");

export type Worker = { id: string; name: string; steps: string[] };
/** Active staff with the steps their work roles allow. */
export async function getWorkers(): Promise<Worker[]> {
  const [staff, roles] = await Promise.all([
    db.staff.findMany({ where: { isActive: true }, select: { id: true, name: true, workRoleId: true, extraRoles: true }, orderBy: { name: "asc" } }),
    getRoles(),
  ]);
  return staff.map((s) => ({ id: s.id, name: s.name, steps: rolesOf(s, roles).flatMap((r) => r.steps) }));
}
/** People whose role covers the step; everyone when no role covers it yet. */
export const whoCan = (workers: Worker[], step: string) => {
  const fit = workers.filter((w) => w.steps.includes(step));
  return fit.length ? fit : workers;
};
