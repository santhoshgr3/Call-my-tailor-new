"use client";

import { useRef, useState } from "react";

/** Asks the phone for its location, then submits the check-in with it. The server checks the distance. */
export function CheckInButton({ action, label }: { action: (fd: FormData) => void | Promise<void>; label: string }) {
  const form = useRef<HTMLFormElement>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  function go() {
    if (!navigator.geolocation) return setMsg("This browser cannot share its location.");
    setBusy(true);
    setMsg("Finding your location...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const f = form.current!;
        (f.elements.namedItem("lat") as HTMLInputElement).value = String(pos.coords.latitude);
        (f.elements.namedItem("lng") as HTMLInputElement).value = String(pos.coords.longitude);
        (f.elements.namedItem("acc") as HTMLInputElement).value = String(Math.round(pos.coords.accuracy));
        f.requestSubmit();
      },
      (err) => {
        setBusy(false);
        setMsg(err.code === err.PERMISSION_DENIED ? "Location is blocked. Allow location for this site in the browser settings, then try again." : "Could not get your location. Switch on GPS and try again.");
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  }

  return (
    <form ref={form} action={action} className="flex flex-col items-start gap-1">
      <input type="hidden" name="lat" />
      <input type="hidden" name="lng" />
      <input type="hidden" name="acc" />
      <button type="button" onClick={go} disabled={busy} className="btn-brand !py-2 !text-[12px]">{busy ? "Checking..." : label}</button>
      {msg && <p className="text-xs font-semibold text-muted" role="status">{msg}</p>}
    </form>
  );
}
