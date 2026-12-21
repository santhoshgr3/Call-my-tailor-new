export const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
/** yyyy-mm-dd of today in India. */
export const todayIST = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
export const isoDay = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");
export const showDay = (d: Date | null) =>
  d ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "No date";
export const showTime = (d: Date) =>
  d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
