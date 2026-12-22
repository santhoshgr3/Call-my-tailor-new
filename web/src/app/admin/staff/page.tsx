import Link from "next/link";
import { PageHeader } from "@/components/admin/ui";
import { TeamManager } from "@/components/staff/TeamManager";

export const dynamic = "force-dynamic";

export default async function AdminStaff({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Staff accounts"
        subtitle="Create logins for the staff app, choose roles, reset passwords or switch people off."
        action={
          <Link href="/staff" className="btn-outline !py-1.5 !text-[11px]">
            Open staff app
          </Link>
        }
      />
      <TeamManager back="admin" selfId={null} error={sp.error} saved={sp.saved} />
    </div>
  );
}
