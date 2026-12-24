"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { hashPassword, verifyPassword, requireAdmin, getCurrentUser } from "@/lib/auth";
import { createStaffSession, destroyStaffSession, getStaff } from "./auth";
import { can, isUserType, normPhone } from "./shared";

const text = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);
const username = (fd: FormData) => text(fd, "username", 40).toLowerCase().replace(/\s+/g, "");

export async function login(fd: FormData) {
  const fail = (code: string): never => redirect(`/staff/login?error=${code}`);
  const s = await db.staff.findUnique({ where: { username: username(fd) } });
  if (!s || !s.isActive) return fail("bad");
  if (s.lockedUntil && s.lockedUntil > new Date()) return fail("locked");
  if (!(await verifyPassword(String(fd.get("password") ?? ""), s.passwordHash))) {
    // 5 wrong tries locks the account for 15 minutes
    const n = s.failedLogins + 1;
    await db.staff.update({
      where: { id: s.id },
      data: { failedLogins: n >= 5 ? 0 : n, lockedUntil: n >= 5 ? new Date(Date.now() + 15 * 60_000) : null },
    });
    return fail(n >= 5 ? "locked" : "bad");
  }
  await db.staff.update({ where: { id: s.id }, data: { failedLogins: 0, lockedUntil: null } });
  await createStaffSession(s.id);
  redirect("/staff");
}

export async function logout() {
  await destroyStaffSession();
  redirect("/staff/login");
}

/** The first manager: only the website admin can create it, and only while there is none. */
export async function createFirstManager(fd: FormData) {
  await requireAdmin();
  if (await db.staff.count({ where: { role: "manager" } })) redirect("/staff/login");
  const name = text(fd, "name", 80);
  const user = username(fd);
  const pw = String(fd.get("password") ?? "");
  if (!name || user.length < 3 || pw.length < 8) redirect("/staff/setup?error=1");
  const s = await db.staff.create({
    data: { name, username: user, role: "manager", passwordHash: await hashPassword(pw) },
  });
  await createStaffSession(s.id);
  redirect("/staff");
}

/** Accounts can be managed by a staff manager (in /staff/employees) or by the website admin (in /admin/staff). */
async function teamManager(fd: FormData) {
  const back = text(fd, "back", 20) === "admin" ? "/admin/staff" : "/staff/employees";
  const staff = await getStaff();
  if (staff && can.employees(staff.role)) return { selfId: staff.id as string | null, back };
  const user = await getCurrentUser();
  if (user?.role === "admin") return { selfId: null, back: "/admin/staff" };
  redirect("/staff/login");
}

async function validWorkRole(id: string) {
  if (!id) return null;
  return (await db.workRole.findUnique({ where: { id }, select: { id: true } }))?.id ?? null;
}

export async function addStaff(fd: FormData) {
  const { back } = await teamManager(fd);
  const name = text(fd, "name", 80);
  const user = username(fd);
  const role = text(fd, "role", 20);
  const pw = String(fd.get("password") ?? "");
  if (!name || user.length < 3 || pw.length < 8 || !isUserType(role)) redirect(`${back}?error=invalid`);
  if (await db.staff.findUnique({ where: { username: user } })) redirect(`${back}?error=taken`);
  await db.staff.create({
    data: {
      name,
      username: user,
      role,
      phone: normPhone(text(fd, "phone", 20)) || null,
      workRoleId: await validWorkRole(text(fd, "workRoleId", 40)),
      passwordHash: await hashPassword(pw),
    },
  });
  redirect(`${back}?saved=1&created=${encodeURIComponent(user)}`);
}

export async function updateStaff(fd: FormData) {
  const { selfId, back } = await teamManager(fd);
  const id = text(fd, "id", 40);
  const role = text(fd, "role", 20);
  const pw = String(fd.get("password") ?? "");
  if (!isUserType(role) || (pw && pw.length < 8)) redirect(`${back}?error=invalid`);
  const self = id === selfId; // a manager can't lock themselves out
  await db.staff.update({
    where: { id },
    data: {
      name: text(fd, "name", 80) || undefined,
      phone: normPhone(text(fd, "phone", 20)) || null,
      workRoleId: await validWorkRole(text(fd, "workRoleId", 40)),
      ...(self ? {} : { role, isActive: fd.get("isActive") === "on" }),
      ...(pw ? { passwordHash: await hashPassword(pw), failedLogins: 0, lockedUntil: null } : {}),
    },
  });
  redirect(`${back}?saved=1`);
}
