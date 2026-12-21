import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { createFirstManager } from "@/lib/staff/actions";
import { Card, Field, inputCls, SubmitButton } from "@/components/admin/ui";

/** One-time: the website admin creates the first staff manager. */
export default async function StaffSetup({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  await requireAdmin();
  if (await db.staff.count({ where: { role: "manager" } })) redirect("/staff/login");
  return (
    <main className="mx-auto max-w-sm px-4 py-12">
      <h1 className="mb-6 text-center text-2xl font-bold text-brand-dark">Create the first manager</h1>
      <Card>
        <form action={createFirstManager} className="space-y-4">
          {error && <p className="text-sm font-semibold text-brand">Fill every box. Username 3+ letters, password 8+.</p>}
          <Field label="Name">
            <input name="name" required className={inputCls} />
          </Field>
          <Field label="Username">
            <input name="username" required minLength={3} autoCapitalize="none" autoComplete="off" className={inputCls} />
          </Field>
          <Field label="Password" hint="At least 8 characters">
            <input name="password" type="password" required minLength={8} autoComplete="new-password" className={inputCls} />
          </Field>
          <SubmitButton className="btn-brand w-full">Create</SubmitButton>
        </form>
      </Card>
    </main>
  );
}
