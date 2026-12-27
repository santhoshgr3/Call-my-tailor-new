"use client";

import Link from "next/link";
import { useEffect } from "react";
import { pruneDrafts, removeDraft, useDrafts } from "./drafts";

/** On the page of a saved order: its draft on this phone is no longer needed. */
export function ClearDraft({ staffId, refId }: { staffId: string; refId: string | null }) {
  useEffect(() => {
    if (refId) removeDraft(staffId, refId);
    pruneDrafts();
  }, [staffId, refId]);
  return null;
}

/** Reminder that orders typed on this phone have not reached the shop yet. */
export function DraftNotice({ staffId }: { staffId: string }) {
  const n = useDrafts(staffId).length;
  if (!n) return null;
  return (
    <Link href="/staff/orders/new" className="flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
      <span>{n} order{n === 1 ? "" : "s"} on this phone not sent yet</span>
      <span className="shrink-0 rounded bg-brand px-3 py-1.5 text-xs font-bold text-white">Finish</span>
    </Link>
  );
}
