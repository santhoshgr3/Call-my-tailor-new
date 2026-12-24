import { requireStaff } from "@/lib/staff/auth";
import { can } from "@/lib/staff/shared";
import { TeamManager } from "@/components/staff/TeamManager";

export default async function Employees({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string; created?: string }> }) {
  const me = await requireStaff(can.employees);
  const sp = await searchParams;
  return (
    <div className="max-w-3xl">
      <h1 className="mb-4 text-2xl font-bold text-brand-dark">Employees</h1>
      <TeamManager back="staff" selfId={me.id} error={sp.error} saved={sp.saved} created={sp.created} />
    </div>
  );
}
