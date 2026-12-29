/** Constants and permission rules for the staff app (safe to import anywhere). */
export const USER_TYPES = {
  manager: "Admin",
  frontdesk: "Front desk",
  field: "Field staff",
  employee: "Employee",
} as const;
export type UserType = keyof typeof USER_TYPES;
export const ACCESS_HELP: Record<UserType, string> = {
  manager: "Everything, including employees, pay and settings",
  frontdesk: "All orders, clients, billing and calendar",
  field: "Home visits, taking orders on the phone, only their own orders",
  employee: "Only the work given to them",
};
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
  /** the whole order list, every customer */
  orders: front,
  /** may create an order (field staff then only see the ones they took) */
  takeOrders: (r: string) => front(r) || r === "field",
  visits: (r: string) => front(r) || r === "field",
  field: (r: string) => r === "field",
  team: (r: string) => r === "manager",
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

/** Where someone starts: workers go straight to their tasks. */
export const homeFor = (role: string) => (can.takeOrders(role) ? "/staff" : "/staff/tasks");

export const DEFAULT_TASKS = ["Marking", "Cutting", "Stitching", "Embroidery", "Finishing", "Trial", "Packing"];
/** Every measuring point a tailor normally takes, with a one-line "how to measure" hint. */
import { CATALOG, CATALOG_HINTS } from "./measure-catalog";
const BASE_HINTS: Record<string, string> = {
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
export { catalogGroup as measureGroup, measureLabel } from "./measure-catalog";
export const MEASURE_HINTS: Record<string, string> = { ...CATALOG_HINTS, ...BASE_HINTS };
export const DEFAULT_MEASUREMENTS = CATALOG.map((c) => c.name);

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

export type StyleFeature = { name: string; options: string[] };
export type TypeTemplate = { name: string; gender: "male" | "female" | "unisex"; measurements: string[]; tasks: string[]; styles?: StyleFeature[] };

const f = (name: string, ...options: string[]): StyleFeature => ({ name, options });
const SHOULDER = f("Shoulder type", "Regular", "Square", "Sloping");
const STYLE_JACKET: StyleFeature[] = [
  f("Lapel", "Notch", "Peak", "Shawl", "Mandarin"),
  f("Buttons", "Single breasted 1", "Single breasted 2", "Single breasted 3", "Double breasted"),
  f("Vents", "No vent", "Single vent", "Double vent"),
  f("Coat pocket", "Flap", "Jetted", "Patch", "Slanted"),
  f("Lining", "Full", "Half", "Unlined"),
  SHOULDER,
];
const STYLE_TROUSER: StyleFeature[] = [
  f("Pleats", "Flat front", "Single pleat", "Double pleat"),
  f("Side pocket type", "Slanted", "Straight", "Cross"),
  f("Back pockets", "None", "One", "Two"),
  f("Leg shape", "Slim", "Straight", "Tapered", "Bootcut"),
  f("Bottom", "Plain", "Cuffed", "Elastic"),
  f("Waistband", "Belt loops", "Side adjusters", "Elastic"),
];
const STYLE_SHIRT: StyleFeature[] = [
  f("Collar", "Regular", "Spread", "Mandarin", "Button-down"),
  f("Cuff", "Single button", "Double button", "French"),
  f("Pocket", "None", "One", "Two"),
  f("Placket", "Plain", "Hidden", "Contrast"),
  f("Back", "Plain", "Box pleat", "Side pleats"),
  SHOULDER,
];
const STYLE_KURTA: StyleFeature[] = [
  f("Neck", "Mandarin", "Round", "V neck", "Collar"),
  f("Sleeve", "Full", "Half", "Three quarter"),
  f("Placket", "Front", "Side", "Hidden"),
  f("Side slit", "Yes", "No"),
  f("Pocket", "None", "Side", "Front"),
];
const STYLE_BLOUSE: StyleFeature[] = [
  f("Front neck", "Round", "U", "V", "Boat", "Square", "Sweetheart", "Collar"),
  f("Back neck", "Round", "U", "V", "Deep U", "Keyhole", "Tie-up"),
  f("Sleeve", "Sleeveless", "Cap", "Short", "Elbow", "Three quarter", "Full"),
  f("Closure", "Front hooks", "Back hooks", "Back zip", "Side zip"),
  f("Padding", "Padded", "Unpadded"),
  f("Lining", "Yes", "No"),
];
const STYLE_SUIT: StyleFeature[] = [...STYLE_JACKET, ...STYLE_TROUSER.slice(0, 4)];
const STYLE_LEHENGA: StyleFeature[] = [f("Skirt", "A-line", "Flared", "Panelled", "Can-can"), f("Waist closure", "Drawstring", "Zip", "Hooks"), f("Dupatta", "Yes", "No"), f("Lining", "Yes", "No")];
const STYLE_SALWAR: StyleFeature[] = [...STYLE_KURTA.slice(0, 3), f("Bottom", "Salwar", "Churidar", "Palazzo", "Pant", "Patiala"), f("Dupatta", "Yes", "No")];
const STYLE_GOWN: StyleFeature[] = [f("Neckline", "Round", "V", "Boat", "Sweetheart", "Off shoulder"), f("Sleeve", "Sleeveless", "Short", "Three quarter", "Full"), f("Back", "Zip", "Open", "Lace-up"), f("Silhouette", "A-line", "Fit and flare", "Straight", "Ball gown")];

/** Style choices saved on a garment type. */
export const parseStyles = (s: string | null | undefined): StyleFeature[] => {
  try {
    const v = JSON.parse(s || "[]");
    return Array.isArray(v) ? v.filter((x) => x && x.name && Array.isArray(x.options)).map((x) => ({ name: String(x.name), options: x.options.map(String).filter(Boolean) })) : [];
  } catch {
    return [];
  }
};
/** "Collar: Regular, Spread" lines (one feature per line) <-> features. */
export const stylesToText = (st: StyleFeature[]) => st.map((x) => `${x.name}: ${x.options.join(", ")}`).join("\n");
export const textToStyles = (t: string): StyleFeature[] =>
  t.split("\n").map((ln) => {
    const i = ln.indexOf(":");
    if (i < 1) return null;
    const options = [...new Set(ln.slice(i + 1).split(",").map((o) => o.trim().slice(0, 40)).filter(Boolean))].slice(0, 20);
    return options.length ? { name: ln.slice(0, i).trim().slice(0, 40), options } : null;
  }).filter((x): x is StyleFeature => !!x).slice(0, 20);
const STD = ["Marking", "Cutting", "Stitching", "Finishing", "Trial", "Packing"];
const QUICK = ["Marking", "Cutting", "Stitching", "Finishing", "Packing"];
const UPPER = ["Neck", "Chest", "Stomach", "Waist", "Hip", "Shoulder", "Back width", "Sleeve length", "Bicep", "Wrist"];
const LOWER = ["Trouser waist", "Seat", "Thigh", "Knee", "Bottom / cuff", "Inseam", "Outseam", "Crotch rise"];
export const TEMPLATES: TypeTemplate[] = [
  { name: "2 piece suit", gender: "male", measurements: [...UPPER, "Jacket length", ...LOWER], tasks: STD, styles: STYLE_SUIT },
  { name: "3 piece suit", gender: "male", measurements: [...UPPER, "Jacket length", ...LOWER], tasks: STD, styles: STYLE_SUIT },
  { name: "Tuxedo", gender: "male", measurements: [...UPPER, "Jacket length", ...LOWER], tasks: STD, styles: STYLE_SUIT },
  { name: "Blazer / Casual suit", gender: "male", measurements: [...UPPER, "Jacket length"], tasks: STD, styles: STYLE_SUIT },
  { name: "Sherwani", gender: "male", measurements: [...UPPER, "Sherwani length", ...LOWER], tasks: ["Marking", "Cutting", "Embroidery", "Stitching", "Finishing", "Trial", "Packing"], styles: STYLE_JACKET },
  { name: "Achkan", gender: "male", measurements: [...UPPER, "Sherwani length", ...LOWER], tasks: ["Marking", "Cutting", "Embroidery", "Stitching", "Finishing", "Trial", "Packing"], styles: STYLE_JACKET },
  { name: "Bandhgala", gender: "male", measurements: [...UPPER, "Jacket length", ...LOWER], tasks: STD, styles: STYLE_JACKET },
  { name: "Nehru jacket", gender: "male", measurements: ["Neck", "Chest", "Stomach", "Waist", "Shoulder", "Jacket length"], tasks: QUICK, styles: STYLE_JACKET },
  { name: "Indo-western", gender: "male", measurements: [...UPPER, "Front length", ...LOWER], tasks: STD, styles: STYLE_JACKET },
  { name: "Kurta / Pathani", gender: "male", measurements: [...UPPER, "Kurta length"], tasks: QUICK, styles: STYLE_KURTA },
  { name: "Kurta jacket set", gender: "male", measurements: [...UPPER, "Kurta length", "Jacket length", "Trouser waist", "Seat", "Bottom / cuff", "Outseam"], tasks: STD, styles: STYLE_KURTA },
  { name: "Shirt", gender: "male", measurements: ["Neck", "Chest", "Stomach", "Waist", "Hip", "Shoulder", "Back width", "Sleeve length", "Bicep", "Wrist", "Shirt length"], tasks: QUICK, styles: STYLE_SHIRT },
  { name: "Pant / Trouser / Chino", gender: "male", measurements: LOWER.concat(["Trouser length"]), tasks: QUICK, styles: STYLE_TROUSER },
  { name: "Waistcoat", gender: "male", measurements: ["Neck", "Chest", "Stomach", "Waist", "Shoulder", "Jacket length"], tasks: QUICK, styles: STYLE_JACKET },
  { name: "Blouse", gender: "female", measurements: ["Bust", "Under bust", "Waist", "Shoulder", "Armhole", "Sleeve round", "Sleeve length", "Blouse length", "Front neck depth", "Back neck depth"], tasks: QUICK, styles: STYLE_BLOUSE },
  { name: "Salwar suit", gender: "female", measurements: ["Bust", "Waist", "Hip", "Shoulder", "Armhole", "Sleeve round", "Sleeve length", "Kurta length", "Salwar length", "Thigh", "Bottom / cuff"], tasks: QUICK, styles: STYLE_SALWAR },
  { name: "Lehenga", gender: "female", measurements: ["Bust", "Under bust", "Waist", "Hip", "Blouse length", "Lehenga length"], tasks: ["Marking", "Cutting", "Embroidery", "Stitching", "Finishing", "Trial", "Packing"], styles: STYLE_LEHENGA },
  { name: "Dress / Gown", gender: "female", measurements: ["Bust", "Under bust", "Waist", "Hip", "Shoulder", "Armhole", "Dress length"], tasks: STD, styles: STYLE_GOWN },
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

/** Adds ?k=v (or &k=v when the address already has a question mark). */
export const addParam = (path: string, k: string, v: string) => `${path}${path.includes("?") ? "&" : "?"}${k}=${encodeURIComponent(v)}`;

/** Great-circle distance in metres between two lat/lng points. */
export function metresBetween(lat1: number, lng1: number, lat2: number, lng2: number) {
  const r = (d: number) => (d * Math.PI) / 180;
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(a)));
}
