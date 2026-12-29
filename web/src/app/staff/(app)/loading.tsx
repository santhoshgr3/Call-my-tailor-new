/** Shown the moment a link is tapped, while the page is fetched. */
export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="animate-pulse space-y-4">
      <div className="h-8 w-48 rounded-lg bg-slate-200" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[1, 2, 3, 4].map((n) => <div key={n} className="h-20 rounded-xl bg-slate-200" />)}</div>
      {[1, 2, 3].map((n) => <div key={n} className="h-24 rounded-xl bg-slate-200" />)}
    </div>
  );
}
