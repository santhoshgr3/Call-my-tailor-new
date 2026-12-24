/** Constants and permission rules for the staff app (safe to import anywhere). */
export const USER_TYPES = {
  manager: "Admin",
  frontdesk: "Front desk",
  employee: "Employee",
} as const;
export type UserType = keyof typeof USER_TYPES;
export const isUserType = (v: string): v is UserType => Object.hasOwn(USER_TYPES, v);

export const LINE_STATUS = {
  new: "New",
  current: "In progress",
  ready: "Ready",
  out: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
} as const;
export type LineStatus = keyof typeof LINE_STATUS;
export const ACTIVE_LINE = ["new", "current", "ready", "out"];

const front = (r: string) => r === "manager" || r === "frontdesk";
export const can = {
  orders: front,
  billing: front,
  assign: front,
  clients: front,
  incoming: front,
  sourcing: front,
  design: front,
  availability: front,
  inventory: (r: string) => r === "manager",
  purchases: (r: string) => r === "manager",
  payroll: (r: string) => r === "manager",
  reports: (r: string) => r === "manager",
  settings: (r: string) => r === "manager",
  employees: (r: string) => r === "manager",
  expenses: (r: string) => r === "manager",
  attendanceAll: (r: string) => r === "manager",
  seeMoney: (r: string) => r !== "employee",
  seeContact: (r: string) => r !== "employee",
};

export const DEFAULT_TASKS = ["Marking", "Cutting", "Stitching", "Embroidery", "Finishing", "Trial", "Packing"];
export const DEFAULT_MEASUREMENTS = ["Chest", "Waist", "Hip", "Shoulder", "Sleeve length", "Length", "Neck", "Armhole", "Thigh", "Inseam", "Bust"];
export const SOURCES = ["Shop / walk-in", "Phone call", "WhatsApp", "Instagram", "Facebook", "Google", "Website", "Home visit", "Reference"];
export const PAY_MODES = { cash: "Cash", upi: "UPI", card: "Card", bank: "Bank transfer" } as const;

export type TypeTemplate = { name: string; gender: "male" | "female" | "unisex"; measurements: string[]; tasks: string[] };
export const TEMPLATES: TypeTemplate[] = [
  { name: "2 piece suit", gender: "male", measurements: ["Chest", "Waist", "Hip", "Shoulder", "Sleeve length", "Length", "Neck", "Thigh", "Inseam"], tasks: ["Marking", "Cutting", "Stitching", "Finishing", "Trial", "Packing"] },
  { name: "3 piece suit", gender: "male", measurements: ["Chest", "Waist", "Hip", "Shoulder", "Sleeve length", "Length", "Neck", "Thigh", "Inseam"], tasks: ["Marking", "Cutting", "Stitching", "Finishing", "Trial", "Packing"] },
  { name: "Blazer", gender: "male", measurements: ["Chest", "Waist", "Shoulder", "Sleeve length", "Length", "Neck"], tasks: ["Marking", "Cutting", "Stitching", "Finishing", "Trial", "Packing"] },
  { name: "Sherwani", gender: "male", measurements: ["Chest", "Waist", "Hip", "Shoulder", "Sleeve length", "Length", "Neck", "Thigh", "Inseam"], tasks: ["Marking", "Cutting", "Embroidery", "Stitching", "Finishing", "Trial", "Packing"] },
  { name: "Bandhgala", gender: "male", measurements: ["Chest", "Waist", "Shoulder", "Sleeve length", "Length", "Neck"], tasks: ["Marking", "Cutting", "Stitching", "Finishing", "Trial", "Packing"] },
  { name: "Kurta", gender: "male", measurements: ["Chest", "Waist", "Hip", "Shoulder", "Sleeve length", "Length", "Neck"], tasks: ["Marking", "Cutting", "Stitching", "Finishing", "Packing"] },
  { name: "Pant / Trouser", gender: "male", measurements: ["Waist", "Hip", "Length", "Thigh", "Inseam"], tasks: ["Marking", "Cutting", "Stitching", "Finishing", "Packing"] },
  { name: "Shirt", gender: "male", measurements: ["Chest", "Waist", "Shoulder", "Sleeve length", "Length", "Neck"], tasks: ["Marking", "Cutting", "Stitching", "Finishing", "Packing"] },
  { name: "Waistcoat", gender: "male", measurements: ["Chest", "Waist", "Shoulder", "Length"], tasks: ["Marking", "Cutting", "Stitching", "Finishing", "Packing"] },
  { name: "Blouse", gender: "female", measurements: ["Bust", "Waist", "Shoulder", "Armhole", "Sleeve length", "Length"], tasks: ["Marking", "Cutting", "Stitching", "Finishing", "Packing"] },
  { name: "Salwar suit", gender: "female", measurements: ["Bust", "Waist", "Hip", "Shoulder", "Armhole", "Sleeve length", "Length"], tasks: ["Marking", "Cutting", "Stitching", "Finishing", "Packing"] },
  { name: "Lehenga", gender: "female", measurements: ["Bust", "Waist", "Hip", "Length"], tasks: ["Marking", "Cutting", "Embroidery", "Stitching", "Finishing", "Trial", "Packing"] },
  { name: "Dress / Gown", gender: "female", measurements: ["Bust", "Waist", "Hip", "Shoulder", "Armhole", "Length"], tasks: ["Marking", "Cutting", "Stitching", "Finishing", "Trial", "Packing"] },
];

export const parseList = (s: string | null | undefined): string[] => {
  try {
    const v = JSON.parse(s || "[]");
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
};
export const parseMap = (s: string | null | undefined): Record<string, string> => {
  try {
    const v = JSON.parse(s || "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : {};
  } catch {
    return {};
  }
};
export const parseSteps = (s: string | null | undefined): { name: string; rate: number }[] => {
  try {
    const v = JSON.parse(s || "[]");
    return Array.isArray(v) ? v.filter((x) => x && x.name).map((x) => ({ name: String(x.name), rate: Math.max(0, Number(x.rate) || 0) })) : [];
  } catch {
    return [];
  }
};

/** Normalises an Indian mobile number to 10 digits, or "" when it can't be one. */
export const normPhone = (s: string) => {
  const d = s.replace(/\D/g, "");
  const t = d.length > 10 ? d.slice(-10) : d;
  return t.length === 10 ? t : "";
};
