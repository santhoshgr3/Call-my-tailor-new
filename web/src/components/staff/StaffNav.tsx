"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

export type NavGroup = { title: string; items: { href: string; label: string }[] };

export function StaffNav({ groups }: { groups: NavGroup[] }) {
  const path = usePathname();
  // the menu closes by itself when you go to another page
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const all = groups.flatMap((g) => g.items);
  // the most specific link wins, so "/staff/orders/new" lights up "+ New order" and not "Orders"
  const here = all.filter((i) => (i.href === "/staff" ? path === "/staff" : path === i.href || path.startsWith(i.href + "/"))).sort((a, b) => b.href.length - a.href.length)[0];
  const active = (href: string) => here?.href === href;
  const single = all.length <= 3; // employees: a couple of links, no need to hide them

  return (
    <nav className="px-2 pb-2 lg:px-3 lg:pb-4">
      {!single && (
        <button
          type="button"
          onClick={() => setOpenOn(open ? null : path)}
          aria-expanded={open}
          className="mb-1 flex w-full items-center justify-between rounded-lg border border-line bg-soft px-3 py-2 text-sm font-bold text-ink lg:hidden"
        >
          <span>{here?.label ?? "Menu"}</span>
          <span className="text-xs text-brand">{open ? "Close ✕" : "Menu ☰"}</span>
        </button>
      )}
      <div className={`${single ? "flex gap-1 lg:block" : open ? "block" : "hidden lg:block"}`}>
        {groups.map((g) => (
          <div key={g.title} className={`${single ? "flex items-center gap-1 lg:mb-3 lg:block" : "mb-2 lg:mb-3"}`}>
            <p className={`${single ? "hidden lg:block" : ""} px-2 pb-1 pt-1 text-[10px] font-bold uppercase tracking-widest text-faint`}>{g.title}</p>
            <div className={single ? "flex gap-1 lg:block" : "grid grid-cols-2 gap-1 lg:block"}>
              {g.items.map((it) => (
                <Link
                  key={it.href}
                  href={it.href}
                  className={`block whitespace-nowrap rounded-xl px-3 py-1.5 text-[13px] font-semibold ${active(it.href) ? "bg-brand text-white" : "text-muted hover:bg-soft hover:text-brand"}`}
                >
                  {it.label}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </nav>
  );
}
