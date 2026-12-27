export const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
/** yyyy-mm-dd of today in India. */
export const todayIST = (offsetDays = 0) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(Date.now() + offsetDays * 86_400_000));
export const isoDay = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : "");
/** Delivery dates are stored as UTC midnight of the chosen day. */
export const dayDate = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
export const showDay = (d: Date | null | undefined) =>
  d ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "No date";
export const showTime = (d: Date | null | undefined) =>
  d ? d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) : "—";
export const clock = (d: Date | null | undefined) =>
  d ? d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) : "—";

export function daysLeft(d: Date | null | undefined): { n: number; label: string; tone: string } | null {
  if (!d) return null;
  const n = Math.round((d.getTime() - dayDate(todayIST()).getTime()) / 86_400_000);
  if (n < 0) return { n, label: `${-n} day${n === -1 ? "" : "s"} late`, tone: "bg-red-100 text-red-700" };
  if (n === 0) return { n, label: "Today", tone: "bg-orange-100 text-orange-700" };
  if (n <= 7) return { n, label: `${n} day${n === 1 ? "" : "s"}`, tone: "bg-teal-100 text-teal-700" };
  return { n, label: `${n} days`, tone: "bg-slate-100 text-slate-600" };
}
export const hoursAgo = (d: Date) => (Date.now() - d.getTime()) / 3_600_000;
