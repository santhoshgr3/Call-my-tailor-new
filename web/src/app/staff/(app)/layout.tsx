import { requireStaff } from "@/lib/staff/auth";
import { logout } from "@/lib/staff/actions";
import { can, USER_TYPES, type UserType } from "@/lib/staff/shared";
import { StaffNav, type NavGroup } from "@/components/staff/StaffNav";
import { BottomNav, type Tab } from "@/components/staff/BottomNav";

export default async function StaffAppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireStaff();
  const r = me.role;
  const groups: NavGroup[] = (
    [
      { title: "Overview", items: [can.takeOrders(r) && { href: "/staff", label: can.field(r) ? "Home" : "Dashboard" }] },
      {
        title: "Operations",
        items: [
          can.orders(r) && { href: "/staff/orders", label: "Orders" },
          can.field(r) && { href: "/staff/my-orders", label: "My orders" },
          can.takeOrders(r) && { href: "/staff/orders/new", label: "+ New order" },
          can.visits(r) && { href: "/staff/visits", label: can.field(r) ? "My visits" : "Home visits" },
          can.settings(r) && { href: "/staff/products", label: "Products" },
          { href: "/staff/tasks", label: "Tasks" },
          can.orders(r) && { href: "/staff/calendar", label: "Calendar" },
          can.availability(r) && { href: "/staff/availability", label: "Check availability" },
          can.incoming(r) && { href: "/staff/incoming", label: "From website" },
          can.sourcing(r) && { href: "/staff/sourcing", label: "Sourcing" },
        ],
      },
      {
        title: "Design",
        items: [can.design(r) && { href: "/staff/design", label: "Design board" }, can.design(r) && { href: "/staff/gallery", label: "Gallery" }],
      },
      {
        title: "Stock",
        items: [
          can.inventory(r) && { href: "/staff/inventory", label: "Inventory" },
          can.purchases(r) && { href: "/staff/purchases", label: "Purchases" },
          can.purchases(r) && { href: "/staff/vendors", label: "Vendors" },
        ],
      },
      {
        title: "Business",
        items: [
          can.clients(r) && { href: "/staff/clients", label: "Clients" },
          can.billing(r) && { href: "/staff/billing", label: "Billing" },
          can.expenses(r) && { href: "/staff/expenses", label: "Expenses" },
          can.reports(r) && { href: "/staff/reports", label: "Reports" },
        ],
      },
      {
        title: "Team",
        items: [
          can.team(r) && { href: "/staff/team", label: "Team performance" },
          can.employees(r) && { href: "/staff/employees", label: "Employees" },
          { href: "/staff/attendance", label: "Attendance" },
          can.payroll(r) && { href: "/staff/payroll", label: "Payroll" },
          can.settings(r) && { href: "/staff/settings", label: "Settings" },
        ],
      },
    ] as { title: string; items: (false | { href: string; label: string })[] }[]
  )
    .map((g) => ({ title: g.title, items: g.items.filter(Boolean) as { href: string; label: string }[] }))
    .filter((g) => g.items.length);
  const tabs = (
    can.takeOrders(r)
      ? [
          { href: "/staff", label: "Home", icon: "home" },
          { href: can.field(r) ? "/staff/my-orders" : "/staff/orders", label: "Orders", icon: "list" },
          { href: "/staff/orders/new", label: "New order", icon: "plus" },
          { href: "/staff/visits", label: "Visits", icon: "pin" },
          can.team(r) ? { href: "/staff/team", label: "Team", icon: "team" } : can.field(r) ? { href: "/staff/attendance", label: "Attendance", icon: "clock" } : { href: "/staff/tasks", label: "Tasks", icon: "check" },
        ]
      : [{ href: "/staff/tasks", label: "Tasks", icon: "check" }, { href: "/staff/attendance", label: "Attendance", icon: "clock" }]
  ) as Tab[];

  return (
    <div className="lg:flex">
      <aside className="border-b border-line bg-white print:hidden lg:sticky lg:top-0 lg:h-screen lg:w-56 lg:shrink-0 lg:overflow-y-auto lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div>
            <span className="block text-base font-extrabold uppercase text-brand-dark">
              Call<span className="text-brand">My</span>Tailor
            </span>
            <span className="text-xs text-faint">
              {me.name} · {USER_TYPES[r as UserType] ?? r}
            </span>
          </div>
          <form action={logout}>
            <button className="text-sm font-semibold text-faint hover:text-brand">Log out</button>
          </form>
        </div>
        <StaffNav groups={groups} />
      </aside>
      <main className="min-w-0 flex-1 px-4 pb-24 pt-5 print:pb-0 lg:px-8 lg:pb-5">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
      <BottomNav tabs={tabs} />
    </div>
  );
}
