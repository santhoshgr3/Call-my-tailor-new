import { redirect } from "next/navigation";
import { getStaff } from "@/lib/staff/auth";
import { login } from "@/lib/staff/actions";
import { Card, Field, inputCls, SubmitButton } from "@/components/admin/ui";

export default async function StaffLogin({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  if (await getStaff()) redirect("/staff");
  return (
    <main className="mx-auto max-w-sm px-4 py-12">
      <h1 className="mb-1 text-center text-2xl font-bold text-brand-dark">Call My Tailor</h1>
      <p className="mb-6 text-center text-sm text-faint">Staff login</p>
      <Card>
        <form action={login} className="space-y-4">
          {error && (
            <p className="text-sm font-semibold text-brand">
              {error === "locked" ? "Too many wrong tries. Wait 15 minutes." : "Wrong username or password."}
            </p>
          )}
          <Field label="Username">
            <input name="username" required autoComplete="username" autoCapitalize="none" className={inputCls} />
          </Field>
          <Field label="Password">
            <input name="password" type="password" required autoComplete="current-password" className={inputCls} />
          </Field>
          <SubmitButton className="btn-brand w-full">Log in</SubmitButton>
        </form>
      </Card>
    </main>
  );
}
