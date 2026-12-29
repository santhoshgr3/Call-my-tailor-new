import Link from "next/link";

export default function StaffNotFound() {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-line bg-white p-8 text-center">
      <h1 className="text-lg font-bold">Nothing here</h1>
      <p className="mt-1 text-sm text-muted">It may have been deleted, or it isn&apos;t yours to open.</p>
      <Link href="/staff" className="btn-brand mt-4 !py-2 !text-[12px]">Home</Link>
    </div>
  );
}
