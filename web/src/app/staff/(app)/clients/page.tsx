import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can, measureLabel, parseMap } from "@/lib/staff/shared";
import { saveClient, saveClientProfile } from "@/lib/staff/misc-actions";
import { balances } from "@/lib/staff/data";
import { rupees, showDay } from "@/lib/staff/format";
import { Field, inputCls, SubmitButton } from "@/components/admin/ui";
import { Notice, Tabs } from "@/components/staff/ui";

export default async function Clients({ searchParams }: { searchParams: Promise<{ q?: string; v?: string; saved?: string; error?: string }> }) {
  await requireStaff(can.clients);
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 60);
  const digits = q.replace(/\D/g, "");
  const owing = sp.v === "due";
  const found = await db.client.findMany({
    where: q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, ...(digits ? [{ phone: { contains: digits } }] : [])] } : {},
    orderBy: { createdAt: "desc" },
    take: owing ? 2000 : 200,
    include: { orders: { select: { id: true, createdAt: true } } },
  });
  const bal = await balances(found.flatMap((c) => c.orders.map((o) => o.id)));
  const rows = found
    .map((c) => ({
      c,
      billed: c.orders.reduce((s, o) => s + (bal.get(o.id)?.total ?? 0), 0),
      due: c.orders.reduce((s, o) => s + (bal.get(o.id)?.due ?? 0), 0),
      last: c.orders.map((o) => o.createdAt).sort((a, b) => b.getTime() - a.getTime())[0],
    }))
    .filter((r) => !owing || r.due > 0)
    .sort((a, b) => (owing ? b.due - a.due : 0));

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-brand-dark">Clients</h1>
      <Notice saved={sp.saved} error={sp.error} errors={{ phone: "A client needs a name and a 10-digit mobile number.", taken: "Another client already has that mobile number." }} />
      <form className="flex gap-2">{owing && <input type="hidden" name="v" value="due" />}<input name="q" type="search" defaultValue={q} placeholder="Search name or phone" aria-label="Search clients" className={inputCls} /><button className="btn-outline !py-2 !text-[12px]">Search</button></form>
      <Tabs tabs={[["", "All"], ["due", "Owe money"]]} active={owing ? "due" : ""} hrefFor={(k) => `/staff/clients?v=${k}${q ? `&q=${encodeURIComponent(q)}` : ""}`} />
      {!rows.length && <p className="rounded-xl border border-line bg-white p-8 text-center text-sm text-faint">{owing ? "Nobody owes money." : q ? "No client matches." : "No clients yet. They are added when you create an order."}</p>}
      <ul className="space-y-2">
        {rows.map(({ c, billed, due, last }) => {
          const { _on, ...prof } = parseMap(c.profile);
          const extra = [c.email, c.dob ? `Birthday ${c.dob.slice(8, 10)}/${c.dob.slice(5, 7)}` : "", c.heardFrom ? `Found us via ${c.heardFrom}` : ""].filter(Boolean).join(" · ");
          return (
            <li key={c.id} className="rounded-xl border border-line bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
                <div className="min-w-0">
                  <b>{c.name}</b> <a href={`tel:${c.phone}`} className="text-sm text-brand">{c.phone}</a>
                  {c.address && <p className="text-xs text-faint">{c.address}</p>}
                  {extra && <p className="text-xs text-faint">{extra}</p>}
                  {c.notes && <p className="text-xs text-muted">{c.notes}</p>}
                </div>
                <p className="text-sm text-muted">{c.orders.length} order{c.orders.length === 1 ? "" : "s"}{last ? `, last ${showDay(last)}` : ""}<span className="block">Billed {rupees(billed)} · <span className={due ? "font-bold text-brand" : ""}>{due ? `Owes ${rupees(due)}` : "Nothing due"}</span></span></p>
              </div>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold text-brand">
                <Link href={`/staff/orders?q=${c.phone}`}>See orders</Link>
                <Link href={`/staff/orders/new?client=${c.id}`}>New order</Link>
                <a href={`https://wa.me/91${c.phone}`} target="_blank" rel="noreferrer">WhatsApp</a>
              </div>
              <div className="mt-2 grid gap-2 text-sm lg:grid-cols-2">
                <details>
                  <summary className="cursor-pointer text-muted">Edit details</summary>
                  <form action={saveClient} className="mt-2 grid gap-2 sm:grid-cols-2">
                    <input type="hidden" name="id" value={c.id} /><input type="hidden" name="q" value={q} />
                    <Field label="Name *"><input name="name" defaultValue={c.name} required className={inputCls} /></Field>
                    <Field label="Mobile *"><input name="phone" type="tel" defaultValue={c.phone} required className={inputCls} /></Field>
                    <Field label="Email"><input name="email" type="email" defaultValue={c.email ?? ""} className={inputCls} /></Field>
                    <Field label="Birthday"><input name="dob" type="date" defaultValue={c.dob ?? ""} className={inputCls} /></Field>
                    <Field label="Address" className="sm:col-span-2"><input name="address" defaultValue={c.address ?? ""} className={inputCls} /></Field>
                    <Field label="Notes about this client" className="sm:col-span-2"><input name="notes" defaultValue={c.notes ?? ""} className={inputCls} /></Field>
                    <div><SubmitButton className="btn-outline !py-1.5 !text-[11px]">Save</SubmitButton></div>
                  </form>
                </details>
                <details>
                  <summary className="cursor-pointer text-muted">Saved measurements ({Object.keys(prof).length}){_on ? ` · ${_on}` : ""}</summary>
                  <form action={saveClientProfile} className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    <input type="hidden" name="id" value={c.id} /><input type="hidden" name="q" value={q} />
                    {Object.entries(prof).map(([k, v]) => <label key={k} className="text-xs text-faint">{measureLabel(k)}<input name={`m_${k}`} defaultValue={v} inputMode="decimal" className="mt-0.5 w-full rounded border border-line px-2 py-1 text-ink" /></label>)}
                    <label className="text-xs text-faint">New point<input name="newName" placeholder="e.g. Chest" className="mt-0.5 w-full rounded border border-line px-2 py-1" /></label>
                    <label className="text-xs text-faint">Inches<input name="newValue" inputMode="decimal" className="mt-0.5 w-full rounded border border-line px-2 py-1" /></label>
                    <div className="self-end"><SubmitButton className="btn-outline !py-1.5 !text-[11px]">Save</SubmitButton></div>
                  </form>
                  <p className="mt-1 text-xs text-faint">Always in inches. These fill in on the client&apos;s next order.</p>
                </details>
              </div>
            </li>
          );
        })}
      </ul>
      {!owing && found.length === 200 && <p className="text-center text-xs text-faint">Showing the newest 200. Search to find older clients.</p>}
    </div>
  );
}
