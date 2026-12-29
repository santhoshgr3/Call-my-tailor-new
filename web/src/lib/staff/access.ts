import "server-only";
import type { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getStaff } from "./auth";
import { can } from "./shared";

/** Which orders this person may open: the office sees all, field staff the ones they took, others none. */
export function orderScope(me: { id: string; role: string }): Prisma.StaffOrderWhereInput {
  if (can.orders(me.role)) return {};
  if (can.takeOrders(me.role)) return { takenById: me.id };
  return { id: { in: [] } };
}

/** The office and field staff have different order pages. */
export const orderHref = (role: string, id: string) => (can.orders(role) ? `/staff/orders/${id}` : `/staff/my-orders/${id}`);

/** Roles that have a Visits page, so a visit can be given to them. */
export const VISIT_ROLES = ["field", "frontdesk", "manager"];

/** The id if this is an active person who can be sent on a visit, otherwise null. */
export async function visitorId(id: string) {
  if (!id) return null;
  return (await db.staff.findFirst({ where: { id, isActive: true, role: { in: VISIT_ROLES } }, select: { id: true } }))?.id ?? null;
}

/** Accounts and work roles: a staff Admin (in /staff/employees) or the website admin (in /admin/staff). */
export async function teamManager() {
  const staff = await getStaff();
  if (staff && can.employees(staff.role)) return { selfId: staff.id as string | null };
  const user = await getCurrentUser();
  if (user?.role === "admin") return { selfId: null };
  redirect("/staff/login");
}
