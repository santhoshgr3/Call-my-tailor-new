"use client";

import { useMemo, useSyncExternalStore } from "react";

/**
 * Unfinished orders, kept on the phone (localStorage) so a refresh, a flat battery or no signal loses nothing.
 * Each draft is removed once the order it became is opened (see ClearDraft).
 */
const PREFIX = "cmt-draft:";
const EVENT = "cmt-drafts";
const KEEP_DAYS = 30;
const key = (staffId: string, ref: string) => `${PREFIX}${staffId}:${ref}`;

export type Draft<T> = { ref: string; at: number; data: T };

export const newRef = () =>
  typeof crypto.randomUUID === "function" ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");

export function saveDraft(staffId: string, ref: string, data: unknown) {
  try {
    localStorage.setItem(key(staffId, ref), JSON.stringify({ at: Date.now(), data }));
    window.dispatchEvent(new Event(EVENT));
  } catch {} // storage full or blocked: the form still works, just without a backup
}

export function removeDraft(staffId: string, ref: string) {
  try {
    localStorage.removeItem(key(staffId, ref));
    window.dispatchEvent(new Event(EVENT));
  } catch {}
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** All of this person's drafts as one string, so React can tell when something changed. */
function snapshot(staffId: string): string {
  try {
    const out: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (k.startsWith(`${PREFIX}${staffId}:`)) out.push(`${JSON.stringify(k.slice(PREFIX.length + staffId.length + 1))}:${localStorage.getItem(k)}`);
    }
    return `{${out.sort().join(",")}}`;
  } catch {
    return "{}";
  }
}

export function useDrafts<T>(staffId: string): Draft<T>[] {
  const raw = useSyncExternalStore(subscribe, () => snapshot(staffId), () => "{}");
  return useMemo(() => {
    try {
      const all = JSON.parse(raw) as Record<string, { at: number; data: T }>;
      return Object.entries(all)
        .map(([ref, v]) => ({ ref, ...v }))
        .sort((a, b) => b.at - a.at);
    } catch {
      return [];
    }
  }, [raw]);
}

/** Customer details should not sit on a phone forever. */
export function pruneDrafts() {
  try {
    for (const k of Object.keys(localStorage)) {
      if (!k.startsWith(PREFIX)) continue;
      const at = Number(JSON.parse(localStorage.getItem(k) ?? "{}").at) || 0;
      if (Date.now() - at > KEEP_DAYS * 864e5) localStorage.removeItem(k);
    }
  } catch {}
}

const subOnline = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};
export const useOnline = () => useSyncExternalStore(subOnline, () => navigator.onLine, () => true);
