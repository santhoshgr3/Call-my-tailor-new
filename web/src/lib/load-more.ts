/** How many products a list shows: 50, then 50 more for every tap on "More" (?n=…). */
export const PAGE_STEP = 50;

export function shownCount(n: string | string[] | undefined): number {
  const v = Number(Array.isArray(n) ? n[0] : n) || PAGE_STEP;
  return Math.min(2000, Math.max(PAGE_STEP, Math.ceil(v / PAGE_STEP) * PAGE_STEP));
}
