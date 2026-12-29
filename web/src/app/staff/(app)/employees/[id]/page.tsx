import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can, USER_TYPES, type UserType } from "@/lib/staff/shared";
import { saveEmployeeDetails } from "@/lib/staff/ops-actions";
import { Card, Field, inputCls, SubmitButton } from "@/components/admin/ui";
import { getRoles, roleNames } from "@/lib/staff/roles";
import { Notice } from "@/components/staff/ui";

export default async function EmployeeDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requireStaff(can.employees);
  const { id } = await params;
  const [s, roles] = await Promise.all([db.staff.findUnique({ where: { id } }), getRoles()]);
  if (!s) notFound();
  return (
    <div className="max-w-3xl space-y-4">
      <Link href="/staff/employees" className="text-sm font-semibold text-brand">← Employees</Link>
      <h1 className="text-2xl font-bold text-brand-dark">{s.name}</h1>
      <p className="text-sm text-muted">{USER_TYPES[s.role as UserType]} · {roleNames(s, roles) || "no work role"} · login <b>{s.username}</b>{s.phone ? ` · ${s.phone}` : ""}</p>
      <Notice saved={(await searchParams).saved} />
      <Card>
        <form action={saveEmployeeDetails} className="grid gap-3 sm:grid-cols-3">
          <input type="hidden" name="id" value={s.id} />
          <Field label="Date of birth"><input name="dob" type="date" defaultValue={s.dob ?? ""} className={inputCls} /></Field>
          <Field label="Gender"><select name="gender" defaultValue={s.gender ?? ""} className={inputCls}><option value="">—</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option></select></Field>
          <Field label="Blood group"><input name="bloodGroup" defaultValue={s.bloodGroup ?? ""} className={inputCls} /></Field>
          <Field label="Emergency contact" className="sm:col-span-2"><input name="emergency" defaultValue={s.emergency ?? ""} placeholder="Name and phone" className={inputCls} /></Field>
          <div />
          <Field label="Address" className="sm:col-span-3"><input name="address" defaultValue={s.address ?? ""} className={inputCls} /></Field>
          <Field label="How they are paid"><select name="salaryBasis" defaultValue={s.salaryBasis} className={inputCls}><option value="monthly">Monthly salary</option><option value="weekly">Weekly wage</option><option value="piece">Per piece (step rates)</option><option value="none">Not paid here</option></select></Field>
          <Field label="Salary / wage (₹)" hint="Not needed for per piece"><input name="salaryAmount" type="number" min={0} defaultValue={s.salaryAmount} className={inputCls} /></Field>
          <div className="flex items-end"><SubmitButton>Save</SubmitButton></div>
        </form>
      </Card>
    </div>
  );
}
