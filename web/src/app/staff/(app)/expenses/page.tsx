import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can } from "@/lib/staff/shared";
import { addExpense, deleteExpense } from "@/lib/staff/misc-actions";
import { rupees, todayIST } from "@/lib/staff/format";
import { Card, Field, inputCls, SubmitButton } from "@/components/admin/ui";
import { ConfirmButton } from "@/components/staff/ConfirmButton";
import { Tile } from "@/components/staff/ui";

export default async function Expenses({ searchParams }: { searchParams: Promise<{ m?: string; error?: string }> }) {
  await requireStaff(can.expenses);
  const sp = await searchParams;
  const m = /^\d{4}-\d{2}$/.test(sp.m ?? "") ? sp.m! : todayIST().slice(0, 7);
  const rows = await db.expense.findMany({ where: { day: { startsWith: m } }, orderBy: [{ day: "desc" }, { createdAt: "desc" }] });
  const total = rows.reduce((s, r) => s + r.amount, 0);
  const cats = Object.entries(rows.reduce<Record<string, number>>((a, r) => ((a[r.category] = (a[r.category] ?? 0) + r.amount), a), {}));
  return (
    <div className="max-w-4xl space-y-4">
      <h1 className="text-2xl font-bold text-brand-dark">Expenses</h1>
      <form className="flex items-center gap-2"><input type="month" name="m" defaultValue={m} className={`${inputCls} max-w-[11rem]`} /><button className="btn-outline !py-2 !text-[12px]">Show</button></form>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><Tile label={`Total ${m}`} value={rupees(total)} />{cats.slice(0, 3).map(([c, v]) => <Tile key={c} label={c} value={rupees(v)} />)}</div>
      <Card>
        <h2 className="mb-3 font-bold">Add expense</h2>
        {sp.error && <p className="mb-2 text-sm font-semibold text-brand">Enter a title and an amount.</p>}
        <form action={addExpense} className="grid gap-3 sm:grid-cols-4">
          <Field label="What for *"><input name="title" required className={inputCls} /></Field>
          <Field label="Amount (₹) *"><input name="amount" type="number" min={1} required className={inputCls} /></Field>
          <Field label="Category"><input name="category" list="exp-cats" defaultValue="General" className={inputCls} /><datalist id="exp-cats">{["General", "Rent", "Electricity", "Fabric", "Salary", "Transport", "Repairs"].map((c) => <option key={c} value={c} />)}</datalist></Field>
          <Field label="Date"><input name="day" type="date" defaultValue={todayIST()} className={inputCls} /></Field>
          <div><SubmitButton>Add</SubmitButton></div>
        </form>
      </Card>
      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full min-w-[520px] text-sm"><thead className="bg-soft text-left text-xs uppercase text-faint"><tr><th className="p-3">Date</th><th>What for</th><th>Category</th><th>Amount</th><th /></tr></thead>
          <tbody>{!rows.length && <tr><td colSpan={5} className="p-8 text-center text-faint">No expenses this month.</td></tr>}
            {rows.map((r) => (<tr key={r.id} className="border-t border-line"><td className="p-3">{r.day}</td><td>{r.title}</td><td>{r.category}</td><td className="font-semibold">{rupees(r.amount)}</td>
              <td className="pr-3"><form action={deleteExpense}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="m" value={m} /><ConfirmButton ask={`Delete “${r.title}”? This cannot be undone.`}>Delete</ConfirmButton></form></td></tr>))}</tbody></table>
      </div>
    </div>
  );
}
