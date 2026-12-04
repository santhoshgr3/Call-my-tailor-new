"use client";

import { useTransition } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { PAGE_STEP } from "@/lib/load-more";

/**
 * "More" button under a product grid. The number of products shown is kept in the URL (?n=100), so
 * coming back from a product page restores the same list.
 */
export function LoadMore({ shown, total }: { shown: number; total: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();

  if (total <= shown) return null;

  function more() {
    const next = new URLSearchParams(params.toString());
    next.set("n", String(shown + PAGE_STEP));
    next.delete("page");
    start(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  }

  return (
    <div className="mt-6 flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={more}
        disabled={pending}
        className="min-w-[160px] bg-brand px-8 py-2.5 text-sm font-bold uppercase tracking-wide text-white transition-colors hover:bg-brand-hover disabled:opacity-60"
      >
        {pending ? "Loading…" : "More"}
      </button>
      <p className="text-xs text-faint">
        Showing {shown} of {total}
      </p>
    </div>
  );
}
