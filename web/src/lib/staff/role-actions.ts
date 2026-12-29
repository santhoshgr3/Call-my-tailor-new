"use server";

import { db } from "@/lib/db";
import { teamManager } from "./access";
import { getShop, saveShop } from "./data";
import { parseList } from "./shared";

const clean = (v: unknown, max: number) => String(v ?? "").replace(/[\n,]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

/** Create or change a work role. Steps typed in for the first time join the shop's list of work steps. */
export async function saveRole(input: { id?: string; name: string; steps: string[] }): Promise<{ error: string } | { role: { id: string; name: string; steps: string[] } }> {
  await teamManager();
  const id = clean(input?.id, 40);
  const name = clean(input?.name, 60);
  if (!name) return { error: "Type a name for the work role." };
  const asked = (Array.isArray(input.steps) ? input.steps : []).map((s) => clean(s, 40)).filter(Boolean).slice(0, 40);
  const same = await db.workRole.findFirst({ where: { name: { equals: name, mode: "insensitive" }, ...(id ? { NOT: { id } } : {}) }, select: { id: true } });
  if (same) return { error: `There is already a work role called “${name}”.` };

  const shop = await getShop();
  const steps: string[] = [];
  const fresh: string[] = [];
  for (const s of asked) {
    const known = [...shop.tasks, ...fresh].find((t) => t.toLowerCase() === s.toLowerCase());
    if (!known) fresh.push(s);
    if (!steps.includes(known ?? s)) steps.push(known ?? s);
  }
  if (shop.tasks.length + fresh.length > 30) return { error: "There can be at most 30 work steps." };
  if (fresh.length) await saveShop({ ...shop, tasks: [...shop.tasks, ...fresh] });

  try {
    const data = { name, tasks: JSON.stringify(steps) };
    const r = id ? await db.workRole.update({ where: { id }, data }) : await db.workRole.create({ data });
    return { role: { id: r.id, name: r.name, steps } };
  } catch {
    return { error: "That didn't save. Please try again." };
  }
}

export async function removeRole(id: string): Promise<{ error?: string }> {
  await teamManager();
  const rid = clean(id, 40);
  const people = await db.staff.findMany({ where: { OR: [{ workRoleId: rid }, { extraRoles: { contains: rid } }] }, select: { id: true, workRoleId: true, extraRoles: true } });
  try {
    await db.$transaction([
      ...people.map((p) => {
        const rest = [p.workRoleId, ...parseList(p.extraRoles)].filter((x): x is string => !!x && x !== rid);
        return db.staff.update({ where: { id: p.id }, data: { workRoleId: rest[0] ?? null, extraRoles: JSON.stringify(rest.slice(1)) } });
      }),
      db.workRole.deleteMany({ where: { id: rid } }),
    ]);
    return {};
  } catch {
    return { error: "That didn't delete. Please try again." };
  }
}
