/** Constants and permission rules for the staff app (safe to import anywhere). */
export const ROLES = {
  manager: "Manager",
  sales: "Sales / front desk",
  field: "Measurement / field",
  tailor: "Tailor / workshop",
} as const;
export type Role = keyof typeof ROLES;

export const STAGES = {
  new: "Order taken",
  measured: "Measured",
  cutting: "Cutting",
  stitching: "Stitching",
  trial: "Trial",
  alteration: "Alteration",
  ready: "Ready",
  delivered: "Delivered",
  cancelled: "Cancelled",
} as const;
export type Stage = keyof typeof STAGES;

export const OPEN_STAGES = Object.keys(STAGES).filter((s) => s !== "delivered" && s !== "cancelled");

export const can = {
  seeAllOrders: (r: string) => r === "manager" || r === "sales",
  createOrder: (r: string) => r === "manager" || r === "sales" || r === "field",
  editOrder: (r: string) => r === "manager" || r === "sales" || r === "field",
  seeMoney: (r: string) => r !== "tailor",
  seeContact: (r: string) => r !== "tailor",
  assign: (r: string) => r === "manager" || r === "sales",
  cancel: (r: string) => r === "manager" || r === "sales",
  seeIncoming: (r: string) => r === "manager" || r === "sales",
  manageTeam: (r: string) => r === "manager",
};

export const isRole = (v: string): v is Role => Object.hasOwn(ROLES, v);
export const isStage = (v: string): v is Stage => Object.hasOwn(STAGES, v);
