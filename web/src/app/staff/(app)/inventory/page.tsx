import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can } from "@/lib/staff/shared";
import { moveStock, saveItem } from "@/lib/staff/ops-actions";
import { showTime } from "@/lib/staff/format";
import { Card, Field, inputCls, SubmitButton } from "@/components/admin/ui";
import { Pill, Tabs, Tile } from "@/components/staff/ui";

const MSG: Record<string, string> = { barcode: "That barcode is already used by another item.", low: "Not enough stock for that.", "1": "Check the name and quantity." };

export default async function Inventory({ searchParams }: { searchParams: Promise<{ q?: string; g?: string; saved?: string; error?: string }> }) {
  await requireStaff(can.inventory);
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 60);
  const all = await db.inventoryItem.findMany({ orderBy: [{ group: "asc" }, { name: "asc" }] });
  const groups = [...new Set(all.map((i) => i.group))];
  const g = groups.includes(sp.g ?? "") ? sp.g! : "";
  const items = all.filter((i) => (!g || i.group === g) && (!q || i.name.toLowerCase().includes(q.toLowerCase()) || i.barcode === q));
  const low = all.filter((i) => i.isActive && i.minStock > 0 && i.stock <= i.minStock);
  const moves = await db.stockMove.findMany({ orderBy: { createdAt: "desc" }, take: 12, include: { item: { select: { name: true, unit: true } } } });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-brand-dark">Inventory</h1>
      {sp.error && <p className="text-sm font-semibold text-brand">{MSG[sp.error] ?? MSG["1"]}</p>}
      {sp.saved && <p className="text-sm font-semibold text-green-700">Saved.</p>}
      <div className="grid grid-cols-3 gap-3"><Tile label="Items" value={all.length} /><Tile label="Groups" value={groups.length} /><Tile label="Low on stock" value={low.length} tone={low.length ? "!border-red-200 !bg-red-50" : ""} /></div>
      <form className="flex gap-2"><input name="q" defaultValue={q} placeholder="Search name or scan barcode" className={inputCls} /><button className="btn-outline !py-2 !text-[12px]">Search</button></form>
      <Tabs tabs={[["", "All"], ...groups.map((x) => [x, x] as [string, string])]} active={g} hrefFor={(k) => `/staff/inventory?g=${encodeURIComponent(k)}`} />
      <ul className="space-y-2">
        {!items.length && <li className="rounded-xl border border-line bg-white p-8 text-center text-sm text-faint">No items.</li>}
        {items.map((i) => {
          const isLow = i.isActive && i.minStock > 0 && i.stock <= i.minStock;
          return (
            <li key={`${i.id}-${i.stock}`} className={`rounded-xl border bg-white p-4 ${isLow ? "border-red-200" : "border-line"} ${i.isActive ? "" : "opacity-60"}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0"><b>{i.name}</b> {isLow && <Pill tone="bg-red-100 text-red-700">Low</Pill>}{!i.isActive && <Pill>Not used</Pill>}<p className="text-xs text-faint">{i.group}{i.barcode ? ` · ${i.barcode}` : ""}{i.minStock > 0 ? ` · warn at ${+i.minStock.toFixed(2)}` : ""}</p></div>
                <b className={`text-lg ${isLow ? "text-brand" : ""}`}>{+i.stock.toFixed(2)} {i.unit}</b>
                <form action={moveStock} className="flex gap-1">
                  <input type="hidden" name="itemId" value={i.id} />
                  <input name="qty" type="number" step="any" min="0.01" required placeholder="Qty" aria-label={`Quantity of ${i.name}`} className="w-20 rounded border border-line px-2 py-1 text-sm" />
                  <button name="kind" value="in" className="btn-outline !px-3 !py-1 !text-[11px]">Add</button>
                  <button name="kind" value="used" className="btn-outline !px-3 !py-1 !text-[11px]">Use</button>
                </form>
              </div>
              <details className="mt-2 text-sm">
                <summary className="cursor-pointer text-muted">Edit</summary>
                <form action={saveItem} className="mt-2 grid gap-3 sm:grid-cols-3">
                  <input type="hidden" name="id" value={i.id} />
                  <Field label="Name *"><input name="name" defaultValue={i.name} required className={inputCls} /></Field>
                  <Field label="Group"><input name="group" list="inv-groups" defaultValue={i.group} className={inputCls} /></Field>
                  <Field label="Unit"><input name="unit" list="inv-units" defaultValue={i.unit} className={inputCls} /></Field>
                  <Field label="Barcode"><input name="barcode" defaultValue={i.barcode ?? ""} className={inputCls} /></Field>
                  <Field label="Warn when below"><input name="minStock" type="number" step="any" min="0" defaultValue={i.minStock} className={inputCls} /></Field>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={i.isActive} className="h-4 w-4" /> Still used</label>
                  <div><SubmitButton className="btn-outline !py-1.5 !text-[11px]">Save</SubmitButton></div>
                </form>
              </details>
            </li>
          );
        })}
      </ul>
      <Card>
        <h2 className="mb-3 font-bold">Add item</h2>
        <form action={saveItem} className="grid gap-3 sm:grid-cols-4">
          <Field label="Name *"><input name="name" required className={inputCls} /></Field>
          <Field label="Group"><input name="group" list="inv-groups" defaultValue="Fabric" className={inputCls} /><datalist id="inv-groups">{[...new Set(["Fabric", "Lining", "Buttons", "Thread", "Zips", "Packing", ...groups])].map((x) => <option key={x} value={x} />)}</datalist></Field>
          <Field label="Unit"><input name="unit" list="inv-units" defaultValue="m" className={inputCls} /><datalist id="inv-units">{["m", "pcs", "spool", "box", "kg"].map((x) => <option key={x} value={x} />)}</datalist></Field>
          <Field label="Barcode"><input name="barcode" className={inputCls} /></Field>
          <Field label="Opening stock"><input name="stock" type="number" step="any" min="0" defaultValue={0} className={inputCls} /></Field>
          <Field label="Warn when below"><input name="minStock" type="number" step="any" min="0" defaultValue={0} className={inputCls} /></Field>
          <div className="flex items-end"><SubmitButton>Add item</SubmitButton></div>
        </form>
      </Card>
      <Card>
        <h2 className="mb-2 font-bold">Recent stock movements</h2>
        <ul className="space-y-1 text-sm text-muted">{moves.map((m) => <li key={m.id}>{m.qty > 0 ? "+" : ""}{+m.qty.toFixed(2)} {m.item.unit} {m.item.name} — {m.reason}{m.note ? ` (${m.note})` : ""} · {m.createdBy} · {showTime(m.createdAt)}</li>)}{!moves.length && <li className="text-faint">None yet.</li>}</ul>
      </Card>
    </div>
  );
}
