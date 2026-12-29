"use client";

import Link from "next/link";

export default function StaffError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-line bg-white p-8 text-center">
      <h1 className="text-lg font-bold">This page didn&apos;t load</h1>
      <p className="mt-1 text-sm text-muted">Check your internet and try again. Before you repeat a payment or an order, look whether it was already saved.</p>
      <div className="mt-4 flex justify-center gap-3"><button onClick={reset} className="btn-brand !py-2 !text-[12px]">Try again</button><Link href="/staff" className="btn-outline !py-2 !text-[12px]">Home</Link></div>
    </div>
  );
}
