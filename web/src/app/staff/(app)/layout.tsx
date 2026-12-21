import Link from "next/link";
import { requireStaff } from "@/lib/staff/auth";
import { logout } from "@/lib/staff/actions";
import { can, ROLES, type Role } from "@/lib/staff/shared";

export default async function StaffAppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireStaff();
  const links = [
    { href: "/staff", label: "Jobs", show: true },
    { href: "/staff/orders/new", label: "+ New order", show: can.createOrder(me.role) },
    { href: "/staff/incoming", label: "From website", show: can.seeIncoming(me.role) },
    { href: "/staff/team", label: "Team", show: can.manageTeam(me.role) },
  ];
  return (
    <>
      <header className="border-b border-line bg-white print:hidden">
        <div className="mx-auto max-w-4xl px-4">
          <div className="flex items-center justify-between gap-3 py-2">
            <p className="text-sm">
              <b className="text-brand-dark">{me.name}</b>{" "}
              <span className="text-faint">· {ROLES[me.role as Role] ?? me.role}</span>
            </p>
            <form action={logout}>
              <button className="text-sm font-semibold text-faint hover:text-brand">Log out</button>
            </form>
          </div>
          <nav className="flex gap-1 overflow-x-auto pb-2">
            {links
              .filter((l) => l.show)
              .map((l) => (
                <Link key={l.href} href={l.href} className="whitespace-nowrap rounded-full border border-line px-3 py-1 text-[13px] font-semibold hover:border-brand hover:text-brand">
                  {l.label}
                </Link>
              ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-5">{children}</main>
    </>
  );
}
