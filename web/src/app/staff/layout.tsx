import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Staff",
  robots: { index: false, follow: false },
  manifest: "/staff/app.webmanifest",
  appleWebApp: { capable: true, title: "CMT Staff", statusBarStyle: "default" },
  icons: { icon: "/favicon.png", apple: "/staff-icon-192.png" },
};

export const viewport: Viewport = { themeColor: "#eef0f5" };

export default function StaffRoot({ children }: { children: React.ReactNode }) {
  // 16px boxes on phones: with smaller text an iPhone zooms the whole page on every tap
  return <div className="staff-glass min-h-screen max-lg:[&_input]:text-base max-lg:[&_select]:text-base max-lg:[&_textarea]:text-base">{children}</div>;
}
