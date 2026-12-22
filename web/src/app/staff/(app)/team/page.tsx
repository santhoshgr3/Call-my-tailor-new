import { requireStaff } from "@/lib/staff/auth";
import { can } from "@/lib/staff/shared";
import { TeamManager } from "@/components/staff/TeamManager";

export default async function Team({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const me = await requireStaff(can.manageTeam);
  const sp = await searchParams;
  return <TeamManager back="staff" selfId={me.id} error={sp.error} saved={sp.saved} />;
}
