"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

/** Shrinks the photo in the browser (max 1600px) before sending it, so phone photos upload fast. */
async function shrink(file: File): Promise<Blob> {
  if (file.size < 600_000) return file;
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return (await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.82))) ?? file;
}

export function ImageUpload({ lineId, withTitle = false, label = "Add photo" }: { lineId?: string; withTitle?: boolean; label?: string }) {
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const cam = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState("Reference");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function pick(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setErr("");
    for (const f of Array.from(files).slice(0, 6)) {
      const body = new FormData();
      body.set("file", await shrink(f), f.name);
      if (lineId) body.set("lineId", lineId);
      if (lineId) body.set("title", kind);
      else if (title) body.set("title", title);
      const r = await fetch("/staff/img", { method: "POST", body }).catch(() => null);
      if (!r) {
        setErr("No internet. The photo was not sent, please try again.");
        break;
      }
      if (!r.ok) {
        setErr((await r.json().catch(() => ({}))).error || "Upload failed");
        break;
      }
    }
    setBusy(false);
    setTitle("");
    if (ref.current) ref.current.value = "";
    if (cam.current) cam.current.value = "";
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {lineId && (
        <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="What is this photo of?" className="rounded border border-line px-2 py-1.5 text-xs">
          {["Reference", "Cloth", "Pattern", "Sample garment"].map((k) => <option key={k}>{k}</option>)}
        </select>
      )}
      {withTitle && <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title (optional)" className="rounded border border-line px-2 py-1.5 text-sm" />}
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => pick(e.target.files)} />
      {lineId && (<>
        <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => pick(e.target.files)} />
        <button type="button" disabled={busy} onClick={() => cam.current?.click()} className="btn-brand !px-3 !py-1.5 !text-[11px] disabled:opacity-50 lg:hidden">Take photo</button>
      </>)}
      <button type="button" disabled={busy} onClick={() => ref.current?.click()} className="btn-outline !px-3 !py-1.5 !text-[11px] disabled:opacity-50">
        {busy ? "Uploading…" : label}
      </button>
      {err && <span className="text-xs font-semibold text-brand">{err}</span>}
    </div>
  );
}
