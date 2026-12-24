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
/** Every measuring point a tailor normally takes, with a one-line "how to measure" hint. */
export const MEASURE_HINTS: Record<string, string> = {
  Neck: "Around the base of the neck, one finger of room",
  Chest: "Fullest part, under the arms, tape level",
  "Upper chest": "Just below the armpits, over the shoulder blades",
  Stomach: "Fullest part of the belly",
  Waist: "Natural waist, over the navel",
  Hip: "Fullest part of the hips / seat",
  Shoulder: "Shoulder bone to shoulder bone across the back",
  "Back width": "Across the back, armpit to armpit",
  "Sleeve length": "Shoulder tip to wrist bone, arm slightly bent",
  Bicep: "Fullest part of the upper arm",
  Wrist: "Around the wrist bone",
  "Jacket length": "Base of the neck (collar seam) down to where the jacket should end",
  "Shirt length": "Base of the neck down to the hem",
  "Kurta length": "Shoulder point down to the hem",
  "Sherwani length": "Base of the neck down to the knee or as wanted",
  "Front length": "Shoulder point, over the chest, to the hem",
  "Trouser waist": "Where the trouser will sit",
  Seat: "Fullest part of the seat",
  Thigh: "Fullest part of the thigh",
  Knee: "Around the knee",
  "Bottom / cuff": "Opening at the ankle",
  Inseam: "Crotch to ankle, inside of the leg",
  Outseam: "Waist to ankle, outside of the leg",
  "Crotch rise": "Waist to crotch while seated",
  "Trouser length": "Waist to ankle bone, outside of the leg",
  Bust: "Fullest part of the bust",
  "Under bust": "Directly under the bust",
  Armhole: "Around the armhole, shoulder tip to under the arm and back",
  "Sleeve round": "Around the upper arm / bicep",
  "Blouse length": "Shoulder to the hem",
  "Front neck depth": "Base of the neck down to where the neckline ends",
  "Back neck depth": "Base of the neck down the back to where the neckline ends",
  "Dress length": "Shoulder to the hem",
  "Lehenga length": "Waist to the floor, in heels if worn",
  "Salwar length": "Waist to ankle",
};
const LENGTHS = new Set(["Jacket length", "Shirt length", "Kurta length", "Sherwani length", "Front length", "Blouse length", "Dress length", "Lehenga length", "Salwar length", "Front neck depth", "Back neck depth"]);
const UPPER_SET = new Set(["Neck", "Upper chest", "Chest", "Stomach", "Waist", "Hip", "Shoulder", "Back width", "Sleeve length", "Bicep", "Wrist", "Bust", "Under bust", "Armhole", "Sleeve round"]);
/** Which part of the body a measuring point belongs to (used to group the boxes). */
export const measureGroup = (name: string) => (LENGTHS.has(name) ? "Lengths" : UPPER_SET.has(name) ? "Upper body" : MEASURE_HINTS[name] ? "Lower body" : "Other");
export const DEFAULT_MEASUREMENTS = Object.keys(MEASURE_HINTS);

export const FITS = { slim: "Slim", regular: "Regular", relaxed: "Relaxed", classic: "Classic" } as const;
/** Quick body-shape notes the cutter needs; saved as plain text on the product. */
export const BODY_OPTIONS: { key: string; choices: string[] }[] = [
  { key: "Shoulders", choices: ["Normal", "Sloping", "Square", "Uneven"] },
  { key: "Stomach", choices: ["Flat", "Medium", "Prominent"] },
  { key: "Posture", choices: ["Normal", "Stooped", "Erect"] },
];

/** "40", "40.5", "40 1/2" or "40½" → number, otherwise NaN. */
export function toNum(v: string): number {
  const t = v.trim().replace("½", " 1/2").replace("¼", " 1/4").replace("¾", " 3/4");
  const m = t.match(/^(\d+(?:\.\d+)?)(?:\s+(\d+)\/(\d+))?$/);
  if (m) return Number(m[1]) + (m[2] ? Number(m[2]) / Number(m[3]) : 0);
  const f = t.match(/^(\d+)\/(\d+)$/);
  return f ? Number(f[1]) / Number(f[2]) : NaN;
}
export const toInches = (n: number, unit: string) => (unit === "cm" ? n / 2.54 : n);
export const fromInches = (n: number, unit: string) => Math.round((unit === "cm" ? n * 2.54 : n) * 10) / 10;

export const SOURCES = ["Shop / walk-in", "Phone call", "WhatsApp", "Instagram", "Facebook", "Google", "Website", "Home visit", "Reference"];
export const PAY_MODES = { cash: "Cash", upi: "UPI", card: "Card", bank: "Bank transfer" } as const;

export type TypeTemplate = { name: string; gender: "male" | "female" | "unisex"; measurements: string[]; tasks: string[] };
const STD = ["Marking", "Cutting", "Stitching", "Finishing", "Trial", "Packing"];
const QUICK = ["Marking", "Cutting", "Stitching", "Finishing", "Packing"];
const UPPER = ["Neck", "Chest", "Stomach", "Waist", "Hip", "Shoulder", "Back width", "Sleeve length", "Bicep", "Wrist"];
const LOWER = ["Trouser waist", "Seat", "Thigh", "Knee", "Bottom / cuff", "Inseam", "Outseam", "Crotch rise"];
export const TEMPLATES: TypeTemplate[] = [
  { name: "2 piece suit", gender: "male", measurements: [...UPPER, "Jacket length", ...LOWER], tasks: STD },
  { name: "3 piece suit", gender: "male", measurements: [...UPPER, "Jacket length", ...LOWER], tasks: STD },
  { name: "Tuxedo", gender: "male", measurements: [...UPPER, "Jacket length", ...LOWER], tasks: STD },
  { name: "Blazer / Casual suit", gender: "male", measurements: [...UPPER, "Jacket length"], tasks: STD },
  { name: "Sherwani", gender: "male", measurements: [...UPPER, "Sherwani length", ...LOWER], tasks: ["Marking", "Cutting", "Embroidery", "Stitching", "Finishing", "Trial", "Packing"] },
  { name: "Achkan", gender: "male", measurements: [...UPPER, "Sherwani length", ...LOWER], tasks: ["Marking", "Cutting", "Embroidery", "Stitching", "Finishing", "Trial", "Packing"] },
  { name: "Bandhgala", gender: "male", measurements: [...UPPER, "Jacket length", ...LOWER], tasks: STD },
  { name: "Nehru jacket", gender: "male", measurements: ["Neck", "Chest", "Stomach", "Waist", "Shoulder", "Jacket length"], tasks: QUICK },
  { name: "Indo-western", gender: "male", measurements: [...UPPER, "Front length", ...LOWER], tasks: STD },
  { name: "Kurta / Pathani", gender: "male", measurements: [...UPPER, "Kurta length"], tasks: QUICK },
  { name: "Kurta jacket set", gender: "male", measurements: [...UPPER, "Kurta length", "Jacket length", "Trouser waist", "Seat", "Bottom / cuff", "Outseam"], tasks: STD },
  { name: "Shirt", gender: "male", measurements: ["Neck", "Chest", "Stomach", "Waist", "Hip", "Shoulder", "Back width", "Sleeve length", "Bicep", "Wrist", "Shirt length"], tasks: QUICK },
  { name: "Pant / Trouser / Chino", gender: "male", measurements: LOWER.concat(["Trouser length"]), tasks: QUICK },
  { name: "Waistcoat", gender: "male", measurements: ["Neck", "Chest", "Stomach", "Waist", "Shoulder", "Jacket length"], tasks: QUICK },
  { name: "Blouse", gender: "female", measurements: ["Bust", "Under bust", "Waist", "Shoulder", "Armhole", "Sleeve round", "Sleeve length", "Blouse length", "Front neck depth", "Back neck depth"], tasks: QUICK },
  { name: "Salwar suit", gender: "female", measurements: ["Bust", "Waist", "Hip", "Shoulder", "Armhole", "Sleeve round", "Sleeve length", "Kurta length", "Salwar length", "Thigh", "Bottom / cuff"], tasks: QUICK },
  { name: "Lehenga", gender: "female", measurements: ["Bust", "Under bust", "Waist", "Hip", "Blouse length", "Lehenga length"], tasks: ["Marking", "Cutting", "Embroidery", "Stitching", "Finishing", "Trial", "Packing"] },
  { name: "Dress / Gown", gender: "female", measurements: ["Bust", "Under bust", "Waist", "Hip", "Shoulder", "Armhole", "Dress length"], tasks: STD },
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
