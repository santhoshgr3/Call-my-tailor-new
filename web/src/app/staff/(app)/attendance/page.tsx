import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can } from "@/lib/staff/shared";
import { checkIn, checkOut, toggleLeave } from "@/lib/staff/misc-actions";
import { decideRequest, requestLeave } from "@/lib/staff/ops-actions";
import { clock, todayIST } from "@/lib/staff/format";
import { getShop } from "@/lib/staff/data";
import { getRoles, roleNames } from "@/lib/staff/roles";
import { Card, inputCls } from "@/components/admin/ui";
import { Notice, Pill, Tile } from "@/components/staff/ui";
import { mapLink } from "@/components/staff/VisitCard";
import { CheckInButton } from "@/components/staff/CheckInButton";

const hours = (a: Date | null, b: Date | null) => (a && b ? ((b.getTime() - a.getTime()) / 3_600_000).toFixed(1) : "—");

export default async function Attendance({ searchParams }: { searchParams: Promise<{ d?: string; sent?: string; error?: string }> }) {
  const me = await requireStaff();
  const today = todayIST();
  const shop = await getShop();
  const d = /^\d{4}-\d{2}-\d{2}$/.test((await searchParams).d ?? "") ? (await searchParams).d! : today;
  const mine = await db.attendance.findUnique({ where: { staffId_day: { staffId: me.id, day: today } } });
  const all = can.attendanceAll(me.role);
  const [staff, rows] = all
    ? await Promise.all([db.staff.findMany({ where: { isActive: true }, select: { id: true, name: true, workRoleId: true, extraRoles: true }, orderBy: { name: "asc" } }), db.attendance.findMany({ where: { day: d } })])
    : [[], []];
  const [pending, mineReq] = await Promise.all([
    all ? db.leaveRequest.findMany({ where: { status: "pending" }, orderBy: { createdAt: "asc" }, include: { staff: { select: { name: true } } } }) : Promise.resolve([]),
    db.leaveRequest.findMany({ where: { staffId: me.id }, orderBy: { createdAt: "desc" }, take: 6 }),
  ]);
  const roles = all ? await getRoles() : [];
  const by = new Map(rows.map((r) => [r.staffId, r]));
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-brand-dark">Attendance</h1>
      <Notice error={(await searchParams).error} errors={{ far: "You are not at the shop, so check-in was refused. Move to the shop and try again.", nogps: "Your location was not received. Allow location for this site and try again." }} />
      <Card>
        <p className="mb-2 text-sm text-muted">Today, {today}</p>
        {mine?.status === "leave" ? <p className="font-semibold">You are marked on leave today.</p> : (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm">Check-in: <b>{clock(mine?.checkIn)}</b> · Check-out: <b>{clock(mine?.checkOut)}</b></p>
            {!mine?.checkIn || mine.checkOut ? <CheckInButton key={mine?.checkOut ? "again" : "first"} optional={!shop.geoRequired && !can.field(me.role)} action={checkIn} label={mine?.checkOut ? "Check in again" : "Check in"} /> : <form action={checkOut}><button className="btn-brand !py-2 !text-[12px]">Check out</button></form>}
          </div>
        )}
      </Card>
      <Card>
        <h2 className="mb-2 font-bold">Ask for leave or overtime</h2>
        {(await searchParams).sent && <p className="mb-2 text-sm font-semibold text-green-700">Request sent.</p>}
        <form action={requestLeave} className="flex flex-wrap items-end gap-2">
          <select name="kind" className="rounded border border-line px-2 py-2 text-sm"><option value="leave">Leave</option><option value="ot">Overtime</option></select>
          <input type="date" name="day" min={today} defaultValue={today} className="rounded border border-line px-2 py-2 text-sm" />
          <input type="number" name="hours" step="0.5" min="0.5" max="12" placeholder="OT hours" className="w-24 rounded border border-line px-2 py-2 text-sm" />
          <input name="reason" placeholder="Reason" className="rounded border border-line px-2 py-2 text-sm" />
          <button className="btn-outline !py-2 !text-[12px]">Send</button>
        </form>
        {mineReq.length > 0 && <ul className="mt-2 text-sm text-muted">{mineReq.map((r) => <li key={r.id}>{r.kind === "ot" ? `Overtime ${r.hours}h` : "Leave"} · {r.day} · <b>{r.status}</b></li>)}</ul>}
      </Card>
      {pending.length > 0 && (
        <Card>
          <h2 className="mb-2 font-bold">Waiting for your decision ({pending.length})</h2>
          <ul className="space-y-2 text-sm">{pending.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2"><span><b>{r.staff.name}</b> — {r.kind === "ot" ? `overtime ${r.hours}h` : "leave"} on {r.day}{r.reason ? ` · ${r.reason}` : ""}</span>
              <form action={decideRequest} className="flex gap-1"><input type="hidden" name="id" value={r.id} /><button name="decision" value="approve" className="btn-brand !px-2.5 !py-1 !text-[11px]">Approve</button><button name="decision" value="reject" className="btn-outline !px-2.5 !py-1 !text-[11px]">Reject</button></form></li>
          ))}</ul>
        </Card>
      )}
      {all && (<>
        <form className="flex items-center gap-2"><input type="date" name="d" defaultValue={d} className={`${inputCls} max-w-[11rem]`} /><button className="btn-outline !py-2 !text-[12px]">Show</button></form>
        <div className="grid grid-cols-3 gap-3">
          <Tile label="Working" value={rows.filter((r) => r.checkIn && !r.checkOut).length} />
          <Tile label="Completed" value={rows.filter((r) => r.checkOut).length} />
          <Tile label="On leave" value={rows.filter((r) => r.status === "leave").length} />
        </div>
        <div className="overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="bg-soft text-left text-xs uppercase text-faint"><tr><th className="p-3">Employee</th><th>Role</th><th>Status</th><th>In</th><th>Out</th><th>Hours</th><th>OT</th><th /></tr></thead>
            <tbody>{staff.map((s) => { const r = by.get(s.id); return (
              <tr key={s.id} className="border-t border-line">
                <td className="p-3 font-semibold">{s.name}</td><td>{roleNames(s, roles) || "—"}</td>
                <td>{r?.status === "leave" ? <Pill tone="bg-red-100 text-red-700">Leave</Pill> : r?.checkOut ? <Pill tone="bg-green-100 text-green-700">Completed</Pill> : r?.checkIn ? <Pill tone="bg-amber-100 text-amber-700">Working</Pill> : <Pill>Not started</Pill>} {r?.place === "field" && r.geo && <a href={mapLink(r.geo)} target="_blank" rel="noreferrer" className="text-xs font-semibold text-brand">Field (map)</a>}</td>
                <td>{clock(r?.checkIn)}</td><td>{clock(r?.checkOut)}</td><td>{hours(r?.checkIn ?? null, r?.checkOut ?? null)}</td><td>{r?.otHours ? `${r.otHours}h` : "—"}</td>
                <td className="pr-3"><form action={toggleLeave}><input type="hidden" name="staffId" value={s.id} /><input type="hidden" name="day" value={d} /><button className="text-xs font-semibold text-brand">{r?.status === "leave" ? "Clear leave" : "Mark leave"}</button></form></td>
              </tr>); })}</tbody>
          </table>
        </div>
      </>)}
    </div>
  );
}
