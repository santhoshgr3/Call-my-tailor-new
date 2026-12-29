import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { db } from "@/lib/db";
import { homeFor } from "./shared";

const COOKIE = "cmt_staff";

// Never falls back to a value that is written in the source code.
function secret() {
  const base = process.env.AUTH_SECRET || process.env.DATABASE_URL;
  if (!base) throw new Error("AUTH_SECRET is not set");
  return createHash("sha256").update(`staff:${base}`).digest();
}

export async function createStaffSession(staffId: string) {
  const token = await new SignJWT({ sub: staffId })
    .setProtectedHeader({ alg: "HS256" })
    .setAudience("cmt-staff")
    .setIssuedAt()
    .setExpirationTime("14d")
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
}

export async function destroyStaffSession() {
  (await cookies()).delete(COOKIE);
}

export async function getStaff() {
  try {
    const token = (await cookies()).get(COOKIE)?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, secret(), { audience: "cmt-staff" });
    const s = await db.staff.findUnique({
      where: { id: String(payload.sub) },
      select: { id: true, name: true, role: true, isActive: true },
    });
    return s?.isActive ? s : null;
  } catch {
    return null;
  }
}

/** Every staff page and action starts here; `allowed` narrows it to certain roles. */
export async function requireStaff(allowed?: (role: string) => boolean) {
  const s = await getStaff();
  if (!s) redirect("/staff/login");
  if (allowed && !allowed(s.role)) redirect(homeFor(s.role));
  return s;
}
