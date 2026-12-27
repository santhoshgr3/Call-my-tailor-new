"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ICON = {
  home: "M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  list: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  plus: "M12 5v14M5 12h14",
  pin: "M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.800 7 11 7 11zM12 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  check: "M5 12.500 10 17l9-10",
  team: "M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20a6.500 6.500 0 0 1 13 0M16 4.500a3.500 3.500 0 0 1 0 6.500M18 14.500a6.500 6.500 0 0 1 3.500 5.500",
};
export type Tab = { href: string; label: string; icon: keyof typeof ICON };

/** Thumb-reach menu on phones. Hidden while an order is being typed, which has its own bar there. */
export function BottomNav({ tabs }: { tabs: Tab[] }) {
  const path = usePathname();
  if (path === "/staff/orders/new" || path === "/orders/new") return null;
  const home = path === "/" || path === "/staff";
  const on = tabs.filter((t) => (t.href === "/staff" ? home : path === t.href || path.startsWith(`${t.href}/`))).sort((a, b) => b.href.length - a.href.length)[0];
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] print:hidden lg:hidden">
      <ul className="mx-auto flex max-w-xl">
        {tabs.map((t) => {
          const plus = t.icon === "plus";
          return (
            <li key={t.href} className="flex-1">
              <Link href={t.href} aria-current={on === t ? "page" : undefined} className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${on === t || plus ? "text-brand" : "text-muted"}`}>
                <span className={plus ? "rounded-full bg-brand p-1.5 text-white" : ""}>
                  <svg viewBox="0 0 24 24" width={plus ? 20 : 22} height={plus ? 20 : 22} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICON[t.icon]} /></svg>
                </span>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
