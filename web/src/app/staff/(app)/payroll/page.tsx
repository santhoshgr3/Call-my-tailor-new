import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can } from "@/lib/staff/shared";
import { generatePayslips, payPayslip, savePayslip } from "@/lib/staff/ops-actions";
import { rupees, todayIST } from "@/lib/staff/format";
import { getRoles, roleNames } from "@/lib/staff/roles";
import { ConfirmButton } from "@/components/staff/ConfirmButton";
import { Card, Field, inputCls, SubmitButton } from "@/components/admin/ui";
import { Pill, Tile } from "@/components/staff/ui";

const BASIS: Record<string, string> = { monthly: "Monthly salary", weekly: "Weekly wage", piece: "Per piece", none: "Not paid here" };

export default async function Payroll({ searchParams }: { searchParams: Promise<{ p?: string; error?: string }> }) {
  await requireStaff(can.payroll);
  const sp = await searchParams;
  const period = /^\d{4}-\d{2}(-\d{2})?$/.test(sp.p ?? "") ? sp.p! : todayIST().slice(0, 7);
  const [slips, unset, roles] = await Promise.all([
    db.payslip.findMany({ where: { period }, include: { staff: { select: { name: true, workRoleId: true, extraRoles: true } } }, orderBy: { staff: { name: "asc" } } }),
    db.staff.count({ where: { isActive: true, salaryBasis: { in: ["monthly", "weekly"] }, salaryAmount: 0 } }),
    getRoles(),
  ]);
  const net = slips.reduce((s, x) => s + x.net, 0), paid = slips.filter((x) => x.status === "paid").reduce((s, x) => s + x.net, 0);
  const label = period.length === 7 ? `Month ${period}` : `Week from ${period}`;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-brand-dark">Payroll</h1>
      {sp.error && <p className="text-sm font-semibold text-brand">Pick a valid month or week.</p>}
      <Card>
        <div className="grid gap-4 sm:grid-cols-2">
          <form action={generatePayslips} className="flex items-end gap-2"><Field label="Monthly pay — month"><input type="month" name="period" defaultValue={period.slice(0, 7)} className={inputCls} /></Field><SubmitButton>Prepare</SubmitButton></form>
          <form action={generatePayslips} className="flex items-end gap-2"><Field label="Weekly pay — any day in the week"><input type="date" name="period" defaultValue={period.length === 10 ? period : todayIST()} className={inputCls} /></Field><SubmitButton>Prepare</SubmitButton></form>
        </div>
        <p className="mt-3 text-xs text-faint">Monthly pay = salary ÷ 26 × days present (max 26). Weekly pay = wage ÷ 6 × days present. Per-piece pay = the step rate × quantity for every step finished in the period. Present days come from Attendance. Set each person&apos;s pay on their Employee page. A finished piece is paid once: work already on a weekly slip is left out of the monthly one, and the other way round. Preparing again refreshes unpaid slips only.</p>
        {unset > 0 && <p className="mt-2 text-sm font-semibold text-amber-700">{unset} active employee(s) have no pay amount set yet.</p>}
      </Card>
      <h2 className="font-bold">{label}</h2>
      <div className="grid grid-cols-3 gap-3"><Tile label="Payslips" value={slips.length} /><Tile label="To pay" value={rupees(net - paid)} tone={net - paid ? "!bg-red-50" : ""} /><Tile label="Paid" value={rupees(paid)} tone="!bg-green-50" /></div>
      {!slips.length && <p className="py-6 text-center text-sm text-faint">No payslips for this period. Use Prepare above.</p>}
      <div className="space-y-2">
        {slips.map((s) => (
          <div key={s.id} className="rounded-xl border border-line bg-white p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p><b>{s.staff.name}</b> <span className="text-xs text-faint">{roleNames(s.staff, roles)} · {BASIS[s.basis] ?? s.basis}</span></p>
              <p className="text-sm">{s.days} day(s) · Pay {rupees(s.base)} · Pieces {rupees(s.pieces)} · <b className="text-base">Net {rupees(s.net)}</b> <Pill tone={s.status === "paid" ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"}>{s.status === "paid" ? `Paid ${s.paidOn}` : "To pay"}</Pill></p>
            </div>
            {s.status === "draft" && (
              <div className="mt-2 flex flex-wrap items-end gap-2">
                <form action={savePayslip} className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="id" value={s.id} />
                  <label className="text-xs">Bonus<input name="bonus" type="number" min={0} defaultValue={s.bonus} className="ml-1 w-24 rounded border border-line px-2 py-1" /></label>
                  <label className="text-xs">Deduction<input name="deduction" type="number" min={0} defaultValue={s.deduction} className="ml-1 w-24 rounded border border-line px-2 py-1" /></label>
                  <label className="text-xs">Note<input name="note" defaultValue={s.note ?? ""} className="ml-1 w-40 rounded border border-line px-2 py-1" /></label>
                  <button className="btn-outline !px-2.5 !py-1 !text-[11px]">Update</button>
                </form>
                <form action={payPayslip}><input type="hidden" name="id" value={s.id} /><ConfirmButton ask={`Mark ${rupees(s.net)} as paid to ${s.staff.name}? It can't be changed afterwards.`} className="btn-brand !px-2.5 !py-1 !text-[11px]">Mark paid</ConfirmButton></form>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
