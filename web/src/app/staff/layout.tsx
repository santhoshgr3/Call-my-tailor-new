import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Staff",
  robots: { index: false, follow: false },
};

export default function StaffRoot({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-[#f6f6f6]">{children}</div>;
}
