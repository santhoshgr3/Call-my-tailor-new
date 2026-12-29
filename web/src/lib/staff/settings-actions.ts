"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "./auth";
import { can, parseList, parseSteps, TEMPLATES, DEFAULT_MEASUREMENTS, textToStyles } from "./shared";
import { getShop, saveShop } from "./data";

const text = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);
const back = (msg = "saved", to = "/staff/settings") => redirect(`${to}${to.includes("?") ? "&" : "?"}${msg}=1`);
const STEPS = "/staff/settings?tab=steps", MEASURES = "/staff/settings?tab=measurements";

export async function saveShopDetails(fd: FormData) {
  await requireStaff(can.settings);
  const cur = await getShop();
  await saveShop({
    ...cur,
    name: text(fd, "name", 80) || cur.name,
    legalName: text(fd, "legalName", 120),
    address: text(fd, "address", 300),
    phone: text(fd, "phone", 30),
    gst: text(fd, "gst", 30),
    terms: text(fd, "terms", 1000),
    capacity: Math.min(500, Math.max(1, Math.round(Number(text(fd, "capacity", 5))) || cur.capacity)),
  });
  back();
}

export async function saveAttendanceLocation(fd: FormData) {
  await requireStaff(can.settings);
  const cur = await getShop();
  const lat = Number(text(fd, "geoLat", 20));
  const lng = Number(text(fd, "geoLng", 20));
  const radius = Math.round(Number(text(fd, "geoRadius", 6)));
  if (!(lat >= -90 && lat <= 90) || !(lng >= -180 && lng <= 180) || !(radius >= 20 && radius <= 5000)) redirect("/staff/settings?tab=attendance&error=geo");
  await saveShop({ ...cur, geoLat: lat, geoLng: lng, geoRadius: radius, geoRequired: fd.get("geoRequired") === "on" });
  back("saved", "/staff/settings?tab=attendance");
}

export async function saveTaskList(fd: FormData) {
  await requireStaff(can.settings);
  const cur = await getShop();
  const tasks = [...new Set(text(fd, "tasks", 1000).split(/[\n,]/).map((t) => t.trim().slice(0, 40)).filter(Boolean))].slice(0, 30);
  if (!tasks.length) back("error", STEPS);
  // a line that was retyped is a rename: products, work roles and open work follow the new name
  const renamed = new Map(cur.tasks.flatMap((old, i) => (!tasks.includes(old) && tasks[i] && !cur.tasks.includes(tasks[i]) ? [[old, tasks[i]] as [string, string]] : [])));
  await saveShop({ ...cur, tasks });
  if (cur.tasks.some((t) => !tasks.includes(t))) {
    const [roles, types] = await Promise.all([db.workRole.findMany(), db.productType.findMany({ select: { id: true, tasks: true } })]);
    const to = (n: string) => renamed.get(n) ?? n;
    await db.$transaction([
      ...roles.map((r) => db.workRole.update({ where: { id: r.id }, data: { tasks: JSON.stringify(parseList(r.tasks).map(to).filter((t) => tasks.includes(t))) } })),
      ...types.filter((t) => parseSteps(t.tasks).some((s) => renamed.has(s.name))).map((t) => db.productType.update({ where: { id: t.id }, data: { tasks: JSON.stringify(parseSteps(t.tasks).map((s) => ({ ...s, name: to(s.name) }))) } })),
      ...[...renamed].map(([a, b]) => db.staffTask.updateMany({ where: { name: a, status: { not: "done" } }, data: { name: b } })),
    ]);
  }
  back("saved", STEPS);
}

const picked = (fd: FormData, k: string) => fd.getAll(k).map(String).filter(Boolean);

export async function addMeasurement(fd: FormData) {
  await requireStaff(can.settings);
  const name = text(fd, "name", 60);
  if (name) await db.measurement.upsert({ where: { name }, create: { name, sortOrder: await db.measurement.count() }, update: {} });
  back("saved", MEASURES);
}

export async function deleteMeasurement(fd: FormData) {
  await requireStaff(can.settings);
  await db.measurement.delete({ where: { id: text(fd, "id", 40) } }).catch(() => null);
  back("saved", MEASURES);
}

export async function saveProductType(fd: FormData) {
  await requireStaff(can.settings);
  const id = text(fd, "id", 40);
  const name = text(fd, "name", 80);
  const gender = ["male", "female", "unisex"].includes(text(fd, "gender", 10)) ? text(fd, "gender", 10) : "unisex";
  if (!name) back("error", id ? `/staff/products/${id}` : "/staff/products/new");
  const shop = await getShop();
  const steps = shop.tasks
    .filter((t) => picked(fd, "tasks").includes(t))
    .map((t) => ({ name: t, rate: Math.max(0, Math.round(Number(fd.get(`rate_${t}`)) || 0)) }));
  const data = {
    name,
    gender,
    price: Math.max(0, Math.round(Number(fd.get("price")) || 0)),
    leadDays: Math.min(365, Math.max(0, Math.round(Number(fd.get("leadDays")) || 0))),
    measurements: JSON.stringify(picked(fd, "measurements")),
    tasks: JSON.stringify(steps),
    styles: JSON.stringify(textToStyles(String(fd.get("styles") ?? ""))),
    isActive: fd.get("isActive") === "on" || !id,
  };
  const dup = await db.productType.findFirst({ where: { name: { equals: name, mode: "insensitive" }, ...(id ? { NOT: { id } } : {}) }, select: { id: true } });
  if (dup) back("duplicate", id ? `/staff/products/${id}` : "/staff/products/new");
  if (id) {
    await db.productType.update({ where: { id }, data });
    back("saved", `/staff/products/${id}`);
  }
  await db.productType.create({ data });
  back("saved", "/staff/products");
}

export async function deleteProductType(fd: FormData) {
  await requireStaff(can.settings);
  await db.productType.delete({ where: { id: text(fd, "id", 40) } }).catch(() => null);
  back("saved", "/staff/products");
}

/** Starter garment types, measurements and work steps — only adds what is missing. */
export async function loadTemplates(fd?: FormData) {
  await requireStaff(can.settings);
  const to = fd && String(fd.get("back") ?? "") === "products" ? "/staff/products" : "/staff/settings";
  const shop = await getShop();
  // a few bulk writes (not one round trip per row) so this stays fast on a remote database
  await db.measurement.createMany({ data: DEFAULT_MEASUREMENTS.map((name, i) => ({ name, sortOrder: i })), skipDuplicates: true });
  const existing = await db.productType.findMany({ select: { id: true, name: true, styles: true } });
  const have = new Set(existing.map((t) => t.name.toLowerCase()));
  const fresh = TEMPLATES.filter((t) => !have.has(t.name.toLowerCase()));
  if (fresh.length)
    await db.productType.createMany({
      data: fresh.map((t) => ({
        name: t.name,
        gender: t.gender,
        measurements: JSON.stringify(t.measurements),
        tasks: JSON.stringify(t.tasks.filter((x) => shop.tasks.includes(x)).map((name) => ({ name, rate: 0 }))),
        styles: JSON.stringify(t.styles ?? []),
        leadDays: t.name.match(/suit|sherwani|achkan|tuxedo|lehenga|gown|bandhgala|indo/i) ? 14 : 7,
      })),
      skipDuplicates: true,
    });
  // garment types made earlier get the starter style options too, but only if they have none yet
  const noStyles = existing.filter((t) => t.styles === "[]");
  const tpl = new Map(TEMPLATES.map((t) => [t.name.toLowerCase(), t]));
  const fill = noStyles.flatMap((t) => { const x = tpl.get(t.name.toLowerCase()); return x?.styles?.length ? [db.productType.update({ where: { id: t.id }, data: { styles: JSON.stringify(x.styles) } })] : []; });
  if (fill.length) await db.$transaction(fill);
  const roles: [string, string[]][] = [
    ["Cutting", ["Marking", "Cutting"]],
    ["Tailoring", ["Stitching"]],
    ["Embroidery", ["Embroidery"]],
    ["Finishing", ["Finishing", "Trial", "Packing"]],
  ];
  await db.workRole.createMany({ data: roles.map(([name, tasks]) => ({ name, tasks: JSON.stringify(tasks.filter((x) => shop.tasks.includes(x))) })), skipDuplicates: true });
  back("saved", to);
}

/** Price and days for every product in one go. */
export async function saveProductPrices(fd: FormData) {
  await requireStaff(can.settings);
  const now = await db.productType.findMany({ select: { id: true, price: true, leadDays: true } });
  const whole = (k: string, max: number, old: number) => {
    const v = fd.get(k);
    if (v === null) return old;
    const n = Math.round(Number(v) || 0);
    return Math.min(max, Math.max(0, n));
  };
  const changes = now
    .map((p) => ({ id: p.id, old: p, price: whole(`price_${p.id}`, 10_000_000, p.price), leadDays: whole(`days_${p.id}`, 365, p.leadDays) }))
    .filter((p) => p.price !== p.old.price || p.leadDays !== p.old.leadDays);
  if (changes.length) await db.$transaction(changes.map((p) => db.productType.update({ where: { id: p.id }, data: { price: p.price, leadDays: p.leadDays } })));
  back("saved", "/staff/products");
}

/** A copy to start a similar product from. It opens straight away for editing. */
export async function copyProduct(fd: FormData) {
  await requireStaff(can.settings);
  const p = await db.productType.findUnique({ where: { id: text(fd, "id", 40) } });
  if (!p) back("saved", "/staff/products");
  const { id: _id, createdAt: _c, ...rest } = p!;
  void _id; void _c;
  const names = new Set((await db.productType.findMany({ select: { name: true } })).map((x) => x.name.toLowerCase()));
  let name = `${rest.name} copy`.slice(0, 80);
  for (let n = 2; names.has(name.toLowerCase()); n++) name = `${rest.name} copy ${n}`.slice(0, 80);
  const c = await db.productType.create({ data: { ...rest, name } });
  redirect(`/staff/products/${c.id}`);
}
