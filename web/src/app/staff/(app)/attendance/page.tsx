import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can } from "@/lib/staff/shared";
import { checkIn, checkOut, toggleLeave } from "@/lib/staff/misc-actions";
import { clock, todayIST } from "@/lib/staff/format";
import { Card, inputCls } from "@/components/admin/ui";
import { Pill, Tile } from "@/components/staff/ui";

const hours = (a: Date | null, b: Date | null) => (a && b ? ((b.getTime() - a.getTime()) / 3_600_000).toFixed(1) : "—");

export default async function Attendance({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  const me = await requireStaff();
  const today = todayIST();
  const d = /^\d{4}-\d{2}-\d{2}$/.test((await searchParams).d ?? "") ? (await searchParams).d! : today;
  const mine = await db.attendance.findUnique({ where: { staffId_day: { staffId: me.id, day: today } } });
  const all = can.attendanceAll(me.role);
  const [staff, rows] = all
    ? await Promise.all([db.staff.findMany({ where: { isActive: true }, select: { id: true, name: true, workRole: { select: { name: true } } }, orderBy: { name: "asc" } }), db.attendance.findMany({ where: { day: d } })])
    : [[], []];
  const by = new Map(rows.map((r) => [r.staffId, r]));
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-brand-dark">Attendance</h1>
      <Card>
        <p className="mb-2 text-sm text-muted">Today, {today}</p>
        {mine?.status === "leave" ? <p className="font-semibold">You are marked on leave today.</p> : (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm">Check-in: <b>{clock(mine?.checkIn)}</b> · Check-out: <b>{clock(mine?.checkOut)}</b></p>
            {!mine?.checkIn || mine.checkOut ? <form action={checkIn}><button className="btn-brand !py-2 !text-[12px]">{mine?.checkOut ? "Check in again" : "Check in"}</button></form> : <form action={checkOut}><button className="btn-brand !py-2 !text-[12px]">Check out</button></form>}
          </div>
        )}
      </Card>
      {all && (<>
        <form className="flex items-center gap-2"><input type="date" name="d" defaultValue={d} className={`${inputCls} max-w-[11rem]`} /><button className="btn-outline !py-2 !text-[12px]">Show</button></form>
        <div className="grid grid-cols-3 gap-3">
          <Tile label="Working" value={rows.filter((r) => r.checkIn && !r.checkOut).length} />
          <Tile label="Completed" value={rows.filter((r) => r.checkOut).length} />
          <Tile label="On leave" value={rows.filter((r) => r.status === "leave").length} />
        </div>
        <div className="overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="bg-soft text-left text-xs uppercase text-faint"><tr><th className="p-3">Employee</th><th>Role</th><th>Status</th><th>In</th><th>Out</th><th>Hours</th><th /></tr></thead>
            <tbody>{staff.map((s) => { const r = by.get(s.id); return (
              <tr key={s.id} className="border-t border-line">
                <td className="p-3 font-semibold">{s.name}</td><td>{s.workRole?.name ?? "—"}</td>
                <td>{r?.status === "leave" ? <Pill tone="bg-red-100 text-red-700">Leave</Pill> : r?.checkOut ? <Pill tone="bg-green-100 text-green-700">Completed</Pill> : r?.checkIn ? <Pill tone="bg-amber-100 text-amber-700">Working</Pill> : <Pill>Not started</Pill>}</td>
                <td>{clock(r?.checkIn)}</td><td>{clock(r?.checkOut)}</td><td>{hours(r?.checkIn ?? null, r?.checkOut ?? null)}</td>
                <td className="pr-3"><form action={toggleLeave}><input type="hidden" name="staffId" value={s.id} /><input type="hidden" name="day" value={d} /><button className="text-xs font-semibold text-brand">{r?.status === "leave" ? "Clear leave" : "Mark leave"}</button></form></td>
              </tr>); })}</tbody>
          </table>
        </div>
      </>)}
    </div>
  );
}
