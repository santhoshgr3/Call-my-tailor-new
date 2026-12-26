import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can, parseList, parseSteps, parseStyles, stylesToText } from "@/lib/staff/shared";
import { getShop } from "@/lib/staff/data";
import { addMeasurement, deleteMeasurement, deleteProductType, deleteWorkRole, loadTemplates, saveAttendanceLocation, saveProductType, saveShopDetails, saveTaskList, saveWorkRole } from "@/lib/staff/settings-actions";
import { Card, Field, inputCls, SubmitButton } from "@/components/admin/ui";

export default async function Settings({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  await requireStaff(can.settings);
  const sp = await searchParams;
  const [shop, roles, meas, types] = await Promise.all([
    getShop(),
    db.workRole.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { staff: true } } } }),
    db.measurement.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.productType.findMany({ orderBy: [{ gender: "asc" }, { name: "asc" }] }),
  ]);
  const checks = (name: string, all: string[], on: string[]) => (
    <div className="flex flex-wrap gap-x-4 gap-y-1">
      {all.map((t) => <label key={t} className="flex items-center gap-1.5 text-sm"><input type="checkbox" name={name} value={t} defaultChecked={on.includes(t)} className="h-4 w-4" />{t}</label>)}
    </div>
  );
  const measNames = meas.map((m) => m.name);

  const typeForm = (t?: (typeof types)[number]) => {
    const steps = t ? parseSteps(t.tasks) : [];
    return (
      <form action={saveProductType} className="space-y-3">
        {t && <input type="hidden" name="id" value={t.id} />}
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="Name"><input name="name" defaultValue={t?.name} required className={inputCls} /></Field>
          <Field label="For"><select name="gender" defaultValue={t?.gender ?? "unisex"} className={inputCls}><option value="male">Men</option><option value="female">Women</option><option value="unisex">Unisex</option></select></Field>
          <Field label="Default price (₹)"><input name="price" type="number" min={0} defaultValue={t?.price ?? 0} className={inputCls} /></Field>
          {t && <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={t.isActive} className="h-4 w-4" /> Active</label>}
        </div>
        <div><p className="mb-1 text-xs font-bold uppercase text-faint">Measurements</p>{checks("measurements", measNames, t ? parseList(t.measurements) : [])}</div>
        <label className="block text-xs font-bold uppercase text-faint">Style options (what the customer can choose)
          <textarea name="styles" rows={4} defaultValue={t ? stylesToText(parseStyles(t.styles)) : ""} placeholder={"Collar: Regular, Spread, Mandarin\nCuff: Single button, French\nPocket: None, One, Two"} className={`${inputCls} mt-1 font-mono text-xs normal-case`} />
          <span className="mt-0.5 block text-[11px] font-normal normal-case text-faint">One choice per line: the name, a colon, then the options separated by commas. Staff tick these on the order form.</span>
        </label>
        <div>
          <p className="mb-1 text-xs font-bold uppercase text-faint">Work steps (in this order) and pay per piece</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {shop.tasks.map((s) => (
              <div key={s} className="flex items-center gap-2 text-sm">
                <label className="flex w-36 items-center gap-1.5"><input type="checkbox" name="tasks" value={s} defaultChecked={steps.some((x) => x.name === s)} className="h-4 w-4" />{s}</label>
                <input name={`rate_${s}`} type="number" min={0} placeholder="₹ rate" defaultValue={steps.find((x) => x.name === s)?.rate || ""} className="w-24 rounded border border-line px-2 py-1 text-xs" />
              </div>
            ))}
          </div>
        </div>
        <SubmitButton className="btn-outline !py-1.5 !text-[11px]">{t ? "Save" : "Add product type"}</SubmitButton>
      </form>
    );
  };

  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold text-brand-dark">Settings</h1>
      {sp.saved && <p className="text-sm font-semibold text-green-700">Saved.</p>}
      {sp.error && <p className="text-sm font-semibold text-brand">That didn't save — check the name and try again.</p>}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><h2 className="font-bold">Quick start</h2><p className="text-xs text-faint">Adds common garment types (suit, sherwani, kurta, blouse ...) with measurements and work steps, plus starter work roles. Nothing is overwritten.</p></div>
          <form action={loadTemplates}><SubmitButton className="btn-brand">Load starter templates</SubmitButton></form>
        </div>
      </Card>

      <Card>
        <h2 className="mb-3 font-bold">Shop details (shown on invoices)</h2>
        <form action={saveShopDetails} className="grid gap-3 sm:grid-cols-2">
          <Field label="Shop name"><input name="name" defaultValue={shop.name} required className={inputCls} /></Field>
          <Field label="Legal name"><input name="legalName" defaultValue={shop.legalName} className={inputCls} /></Field>
          <Field label="Phone"><input name="phone" defaultValue={shop.phone} className={inputCls} /></Field>
          <Field label="GST number"><input name="gst" defaultValue={shop.gst} className={inputCls} /></Field>
          <Field label="Pieces the shop can finish per day" hint="Used by Check availability"><input name="capacity" type="number" min={1} defaultValue={shop.capacity} className={inputCls} /></Field>
          <Field label="Address" className="sm:col-span-2"><input name="address" defaultValue={shop.address} className={inputCls} /></Field>
          <Field label="Terms & conditions" className="sm:col-span-2"><textarea name="terms" rows={3} defaultValue={shop.terms} className={inputCls} /></Field>
          <div><SubmitButton>Save</SubmitButton></div>
        </form>
      </Card>

      <Card>
        <h2 className="mb-1 font-bold">Attendance location</h2>
        <p className="mb-3 text-xs text-faint">Staff can check in only when their phone is within this distance of the shop. They must allow location access in the browser.</p>
        <form action={saveAttendanceLocation} className="grid gap-3 sm:grid-cols-3">
          <Field label="Latitude"><input name="geoLat" defaultValue={shop.geoLat} inputMode="decimal" required className={inputCls} /></Field>
          <Field label="Longitude"><input name="geoLng" defaultValue={shop.geoLng} inputMode="decimal" required className={inputCls} /></Field>
          <Field label="Allowed distance (metres)" hint="20 to 5000"><input name="geoRadius" type="number" min={20} max={5000} defaultValue={shop.geoRadius} required className={inputCls} /></Field>
          <label className="flex items-center gap-2 text-sm sm:col-span-3"><input type="checkbox" name="geoRequired" defaultChecked={shop.geoRequired} className="h-4 w-4" /> Require the shop location to check in</label>
          <div><SubmitButton>Save</SubmitButton></div>
        </form>
      </Card>

      <Card>
        <h2 className="mb-1 font-bold">Work steps</h2>
        <p className="mb-3 text-xs text-faint">The steps a garment goes through. One per line, in working order. Choose which steps each garment type uses below.</p>
        <form action={saveTaskList} className="flex flex-col gap-3 sm:flex-row"><textarea name="tasks" rows={4} defaultValue={shop.tasks.join("\n")} className={inputCls} /><div><SubmitButton>Save</SubmitButton></div></form>
      </Card>

      <Card>
        <h2 className="mb-1 font-bold">Work roles</h2>
        <p className="mb-3 text-xs text-faint">A work role says which steps a person can be given, e.g. Cutting master → Marking, Cutting.</p>
        <div className="space-y-3">
          {roles.map((r) => (
            <form key={r.id} action={saveWorkRole} className="space-y-2 rounded border border-line p-3">
              <input type="hidden" name="id" value={r.id} />
              <div className="flex flex-wrap items-center gap-2"><input name="name" defaultValue={r.name} required className={`${inputCls} max-w-xs`} /><span className="text-xs text-faint">{r._count.staff} employee(s)</span></div>
              {checks("tasks", shop.tasks, parseList(r.tasks))}
              <div className="flex gap-3"><SubmitButton className="btn-outline !py-1 !text-[11px]">Save</SubmitButton><button formAction={deleteWorkRole} className="text-xs text-faint hover:text-brand">Delete</button></div>
            </form>
          ))}
          <form action={saveWorkRole} className="space-y-2 rounded border border-dashed border-line p-3">
            <input name="name" placeholder="New work role, e.g. Tailoring" required className={`${inputCls} max-w-xs`} />
            {checks("tasks", shop.tasks, [])}
            <SubmitButton className="btn-outline !py-1 !text-[11px]">Add role</SubmitButton>
          </form>
        </div>
      </Card>

      <Card>
        <h2 className="mb-1 font-bold">Common measurements ({meas.length})</h2>
        <p className="mb-3 text-xs text-faint">Create a measurement once and reuse it on many garment types.</p>
        <div className="mb-3 flex flex-wrap gap-2">
          {meas.map((m) => (
            <form key={m.id} action={deleteMeasurement} className="flex items-center gap-1 rounded-full border border-line px-3 py-1 text-sm"><input type="hidden" name="id" value={m.id} />{m.name}<button aria-label={`Delete ${m.name}`} className="text-faint hover:text-brand">×</button></form>
          ))}
        </div>
        <form action={addMeasurement} className="flex max-w-sm gap-2"><input name="name" placeholder="e.g. Shoulder width" required className={inputCls} /><SubmitButton>Add</SubmitButton></form>
      </Card>

      <Card>
        <h2 className="mb-3 font-bold">Garment types ({types.length})</h2>
        <div className="space-y-3">
          {types.map((t) => (
            <details key={t.id} className="rounded border border-line p-3">
              <summary className="cursor-pointer font-semibold">{t.name} <span className="font-normal text-faint">· {t.gender} · ₹{t.price} · {parseSteps(t.tasks).length} steps{t.isActive ? "" : " · inactive"}</span></summary>
              <div className="mt-3">{typeForm(t)}<form action={deleteProductType} className="mt-2"><input type="hidden" name="id" value={t.id} /><button className="text-xs text-faint hover:text-brand">Delete garment type</button></form></div>
            </details>
          ))}
          <details className="rounded border border-dashed border-brand p-3" open={!types.length}>
            <summary className="cursor-pointer font-semibold text-brand">+ Add garment type</summary>
            <div className="mt-3">{typeForm()}</div>
          </details>
        </div>
      </Card>
    </div>
  );
}
