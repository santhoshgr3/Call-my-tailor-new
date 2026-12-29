import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can } from "@/lib/staff/shared";
import { getShop } from "@/lib/staff/data";
import { addMeasurement, deleteMeasurement, loadTemplates, saveAttendanceLocation, saveShopDetails, saveTaskList } from "@/lib/staff/settings-actions";
import { Tabs } from "@/components/staff/ui";
import { ConfirmButton } from "@/components/staff/ConfirmButton";
import { Card, Field, inputCls, SubmitButton } from "@/components/admin/ui";

const TABS: [string, string][] = [["shop", "Shop details"], ["attendance", "Attendance location"], ["steps", "Work steps"], ["measurements", "Measurements"]];

export default async function Settings({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string; tab?: string }> }) {
  await requireStaff(can.settings);
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab! : "shop";
  const [shop, meas, typeCount] = await Promise.all([
    getShop(),
    db.measurement.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.productType.count(),
  ]);
  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold text-brand-dark">Settings</h1>
      <Tabs tabs={TABS} active={tab} hrefFor={(k) => `/staff/settings?tab=${k}`} />
      {sp.saved && <p className="text-sm font-semibold text-green-700">Saved.</p>}
      {sp.error && <p className="text-sm font-semibold text-brand">That didn&apos;t save. Check what you typed and try again.</p>}

      {tab === "shop" && (
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><h2 className="font-bold">Quick start</h2><p className="text-xs text-faint">Adds common products (suit, sherwani, kurta, blouse ...) with measurements, style options and work steps, plus starter work roles. Nothing is overwritten.</p></div>
          <form action={loadTemplates}><SubmitButton className="btn-brand">Load starter templates</SubmitButton></form>
        </div>
      </Card>
      )}

      {tab === "shop" && (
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
      )}

      {tab === "attendance" && (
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
      )}

      {tab === "steps" && (
      <Card>
        <h2 className="mb-1 font-bold">Work steps</h2>
        <p className="mb-3 text-xs text-faint">The steps a garment goes through. One per line, in working order. Retype a line to rename a step everywhere. Choose which steps each product uses under <Link href="/staff/products" className="font-semibold text-brand">Products</Link>, and who can do them under <Link href="/staff/employees?tab=roles" className="font-semibold text-brand">Employees → Work roles</Link>.</p>
        <form action={saveTaskList} className="flex flex-col gap-3 sm:flex-row"><textarea name="tasks" rows={Math.max(6, shop.tasks.length + 1)} defaultValue={shop.tasks.join("\n")} className={inputCls} /><div><SubmitButton>Save</SubmitButton></div></form>
      </Card>
      )}

      {tab === "measurements" && (
      <Card>
        <h2 className="mb-1 font-bold">Common measurements ({meas.length})</h2>
        <p className="mb-3 text-xs text-faint">Create a measurement once and reuse it on many garment types.</p>
        <div className="mb-3 flex flex-wrap gap-2">
          {meas.map((m) => (
            <form key={m.id} action={deleteMeasurement} className="flex items-center gap-1 rounded-full border border-line px-3 py-1 text-sm"><input type="hidden" name="id" value={m.id} />{m.name}<ConfirmButton ask={`Delete the measurement “${m.name}”? Products and orders that use it keep it.`} aria-label={`Delete ${m.name}`} className="px-1 text-base leading-none text-faint hover:text-brand">×</ConfirmButton></form>
          ))}
        </div>
        <form action={addMeasurement} className="flex max-w-sm gap-2"><input name="name" placeholder="e.g. Shoulder width" required className={inputCls} /><SubmitButton>Add</SubmitButton></form>
      </Card>
      )}

      {tab === "shop" && (
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><h2 className="font-bold">Products ({typeCount})</h2><p className="text-xs text-faint">Garments you make, with price, measurements, style options and work steps. They moved to their own page.</p></div>
          <Link href="/staff/products" className="btn-brand">Open Products</Link>
        </div>
      </Card>
      )}
    </div>
  );
}
