"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";

const OPTIONS: { value: string; label: string }[] = [
  { value: "default", label: "Default" },
  { value: "name-asc", label: "Name (A - Z)" },
  { value: "name-desc", label: "Name (Z - A)" },
  { value: "price-asc", label: "Price (Low > High)" },
  { value: "price-desc", label: "Price (High > Low)" },
  { value: "rating-desc", label: "Rating (Highest)" },
];

export function SortSelect({ sort, perPage, compact = false }: { sort: string; perPage: number; compact?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  function update(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    next.set(key, value);
    next.delete("page");
    router.push(`${pathname}?${next.toString()}`);
  }

  // phone toolbar: just a sort icon and the sort dropdown
  if (compact) {
    return (
      <label className="flex min-w-0 items-center gap-1.5">
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-ink" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <path d="M6 4v16M3 17l3 3 3-3M12 6h8M12 11h6M12 16h4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="sr-only">Sort by</span>
        <select
          value={sort}
          onChange={(e) => update("sort", e.target.value)}
          className="h-8 w-full min-w-0 flex-1 border border-line bg-white px-2 !text-[14px] outline-none"
        >
          {OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-4 text-xs">
      <label className="flex items-center gap-2">
        <span className="font-semibold uppercase text-faint">Sort By:</span>
        <select
          value={sort}
          onChange={(e) => update("sort", e.target.value)}
          className="border border-line bg-white px-2 py-1.5 outline-none"
        >
          {OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2">
        <span className="font-semibold uppercase text-faint">Show:</span>
        <select
          value={String(perPage)}
          onChange={(e) => update("show", e.target.value)}
          className="border border-line bg-white px-2 py-1.5 outline-none"
        >
          {[15, 25, 50, 75, 100].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
