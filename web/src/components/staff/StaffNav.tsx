"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavGroup = { title: string; items: { href: string; label: string }[] };

export function StaffNav({ groups }: { groups: NavGroup[] }) {
  const path = usePathname();
  const active = (href: string) => (href === "/staff" ? path === "/staff" : path === href || path.startsWith(href + "/"));
  return (
    <nav className="flex gap-1 overflow-x-auto px-2 pb-2 lg:block lg:overflow-visible lg:px-3 lg:pb-4">
      {groups.map((g) => (
        <div key={g.title} className="flex shrink-0 items-center gap-1 lg:mb-3 lg:block">
          <p className="hidden px-2 pb-1 text-[10px] font-bold uppercase tracking-widest text-faint lg:block">{g.title}</p>
          {g.items.map((it) => (
            <Link
              key={it.href}
              href={it.href}
              className={`block whitespace-nowrap rounded-full px-3 py-1 text-[13px] font-semibold lg:rounded lg:py-1.5 ${active(it.href) ? "bg-brand text-white" : "text-muted hover:bg-soft hover:text-brand"}`}
            >
              {it.label}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}
