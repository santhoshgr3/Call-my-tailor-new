"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { hashPassword, verifyPassword, requireAdmin } from "@/lib/auth";
import { createStaffSession, destroyStaffSession } from "./auth";
import { teamManager } from "./access";
import { homeFor, isUserType, normPhone } from "./shared";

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
  redirect(homeFor(s.role));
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

const backTo = (fd: FormData) => (text(fd, "back", 20) === "admin" ? "/admin/staff" : "/staff/employees");

/** The ticked work roles that really exist: the first is the main one, the rest are extra. */
async function pickedRoles(fd: FormData) {
  const asked = [...new Set(fd.getAll("roles").map((v) => String(v).slice(0, 40)))].slice(0, 30);
  const found = asked.length ? await db.workRole.findMany({ where: { id: { in: asked } }, select: { id: true } }) : [];
  const ids = asked.filter((id) => found.some((r) => r.id === id));
  return { workRoleId: ids[0] ?? null, extraRoles: JSON.stringify(ids.slice(1)) };
}

type Result = Promise<{ error: string } | void>;

export async function addStaff(fd: FormData): Result {
  await teamManager();
  const name = text(fd, "name", 80);
  const user = username(fd);
  const role = text(fd, "role", 20);
  const phone = text(fd, "phone", 20);
  const pw = String(fd.get("password") ?? "");
  if (!name) return { error: "Type the person's name." };
  if (user.length < 3) return { error: "The username needs at least 3 letters." };
  if (pw.length < 8) return { error: "The password needs at least 8 characters." };
  if (phone && !normPhone(phone)) return { error: "The mobile number needs 10 digits." };
  if (!isUserType(role)) return { error: "Choose what they can open in the app." };
  if (await db.staff.findUnique({ where: { username: user } })) return { error: `The username “${user}” is already used. Try another.` };
  await db.staff.create({
    data: { name, username: user, role, phone: normPhone(phone) || null, ...(await pickedRoles(fd)), passwordHash: await hashPassword(pw) },
  });
  redirect(`${backTo(fd)}?created=${encodeURIComponent(user)}`);
}

export async function updateStaff(fd: FormData): Result {
  const { selfId } = await teamManager();
  const id = text(fd, "id", 40);
  const name = text(fd, "name", 80);
  const role = text(fd, "role", 20);
  const phone = text(fd, "phone", 20);
  const pw = String(fd.get("password") ?? "");
  if (!name) return { error: "Type the person's name." };
  if (pw && pw.length < 8) return { error: "The new password needs at least 8 characters." };
  if (phone && !normPhone(phone)) return { error: "The mobile number needs 10 digits." };
  if (!isUserType(role)) return { error: "Choose what they can open in the app." };
  if (!(await db.staff.findUnique({ where: { id }, select: { id: true } }))) return { error: "This person is no longer in the list. Refresh the page." };
  const self = id === selfId; // a manager can't lock themselves out
  await db.staff.update({
    where: { id },
    data: {
      name,
      phone: normPhone(phone) || null,
      ...(await pickedRoles(fd)),
      ...(self ? {} : { role, isActive: fd.get("isActive") === "on" }),
      ...(pw ? { passwordHash: await hashPassword(pw), failedLogins: 0, lockedUntil: null } : {}),
    },
  });
  redirect(`${backTo(fd)}?saved=1`);
}
