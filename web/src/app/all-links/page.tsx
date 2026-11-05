import type { Metadata } from "next";
import { getAllLinks, type AllLinksIcon } from "@/lib/all-links";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "All Links",
  description: "Call My Tailor — website, home visit booking, Instagram, Facebook, YouTube and client gallery.",
};

const SERIF = "'Playfair Display', Georgia, 'Times New Roman', serif";

/* ---------- icons (white glyph inside a coloured badge) ---------- */
function Glyph({ icon }: { icon: AllLinksIcon }) {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (icon) {
    case "website":
      return (
        <svg viewBox="0 0 24 24" className="h-[52%] w-[52%]" {...p}>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3z" />
        </svg>
      );
    case "home":
      return (
        <svg viewBox="0 0 24 24" className="h-[56%] w-[56%]" fill="currentColor">
          <path d="M12 3.2 2.5 11.1l1.3 1.5L5 11.6V20h5v-5h4v5h5v-8.4l1.2 1 1.3-1.5z" />
        </svg>
      );
    case "instagram":
      return (
        <svg viewBox="0 0 24 24" className="h-[54%] w-[54%]" {...p} strokeWidth={2}>
          <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "facebook":
      return (
        <svg viewBox="0 0 24 24" className="h-[58%] w-[58%]" fill="currentColor">
          <path d="M13.5 21v-7.6h2.6l.4-3h-3V8.5c0-.9.3-1.5 1.5-1.5h1.6V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21z" />
        </svg>
      );
    case "youtube":
      return (
        <svg viewBox="0 0 24 24" className="h-[58%] w-[58%]">
          <rect x="2.5" y="5.5" width="19" height="13" rx="4" fill="#fff" />
          <path d="M10 9v6l5.2-3z" fill="#e62117" />
        </svg>
      );
    case "gallery":
      return (
        <svg viewBox="0 0 24 24" className="h-[52%] w-[52%]" {...p}>
          <rect x="3" y="4" width="18" height="16" rx="2.5" />
          <circle cx="8.5" cy="9.5" r="1.8" />
          <path d="m4 18 5.5-5.5 4 4 2.5-2.5L20 18" />
        </svg>
      );
    case "whatsapp":
      return (
        <svg viewBox="0 0 24 24" className="h-[56%] w-[56%]" fill="currentColor">
          <path d="M12 2.5A9.4 9.4 0 0 0 4 16.8L2.7 21.3l4.6-1.2A9.4 9.4 0 1 0 12 2.5zm0 17.1c-1.4 0-2.8-.4-4-1.1l-.3-.2-2.7.7.7-2.6-.2-.3a7.7 7.7 0 1 1 6.5 3.5zm4.2-5.8c-.2-.1-1.4-.7-1.6-.8s-.4-.1-.5.1l-.7.9c-.1.2-.3.2-.5.1a6.3 6.3 0 0 1-3.1-2.7c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.7-1.7c-.2-.4-.4-.4-.5-.4h-.5a.9.9 0 0 0-.7.3 2.8 2.8 0 0 0-.9 2.1 4.9 4.9 0 0 0 1 2.6 11.2 11.2 0 0 0 4.3 3.8c1.6.7 2.2.7 3 .6.5-.1 1.4-.6 1.6-1.1s.2-1 .1-1.1-.2-.2-.4-.3z" />
        </svg>
      );
    case "linkedin":
      return (
        <svg viewBox="0 0 24 24" className="h-[50%] w-[50%]" fill="currentColor">
          <path d="M5.3 8.7h3v10.6h-3zM6.8 4a1.8 1.8 0 1 1 0 3.5 1.8 1.8 0 0 1 0-3.5zM10.1 8.7h2.9v1.5c.4-.8 1.4-1.7 3-1.7 3.2 0 3.8 2.1 3.8 4.8v6h-3v-5.3c0-1.3 0-2.9-1.8-2.9s-2 1.4-2 2.8v5.4h-2.9z" />
        </svg>
      );
    case "pinterest":
      return (
        <svg viewBox="0 0 24 24" className="h-[56%] w-[56%]" fill="currentColor">
          <path d="M12.3 2.5c-5.2 0-7.8 3.7-7.8 6.8 0 1.9.7 3.5 2.2 4.1.2.1.5 0 .5-.3l.2-.9c.1-.3 0-.4-.2-.6a3.6 3.6 0 0 1-.8-2.5c0-3.2 2.4-6.1 6.3-6.1 3.4 0 5.3 2.1 5.3 4.9 0 3.7-1.6 6.8-4 6.8a2 2 0 0 1-2-2.4c.4-1.6 1.1-3.4 1.1-4.6 0-1-.6-1.9-1.7-1.9-1.4 0-2.5 1.4-2.5 3.3 0 1.2.4 2 .4 2l-1.6 6.9a14 14 0 0 0 0 4.8.2.2 0 0 0 .3.1 12.5 12.5 0 0 0 2.2-4.1l.9-3.4a3.6 3.6 0 0 0 3 1.6c4 0 6.7-3.6 6.7-8.5 0-3.7-3.1-7.2-7.8-7.2z" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className="h-[52%] w-[52%]" fill="currentColor">
          <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z" />
        </svg>
      );
  }
}

const BADGE: Record<string, string> = {
  instagram: "bg-[radial-gradient(circle_at_30%_110%,#fdf497_0%,#fd5949_45%,#d6249f_60%,#285aeb_90%)]",
  facebook: "bg-[#1877f2]",
  youtube: "bg-[#e62117]",
  whatsapp: "bg-[#25d366]",
  linkedin: "bg-[#0a66c2]",
  pinterest: "bg-[#e60023]",
};

export default async function AllLinksPage() {
  const cfg = await getAllLinks();

  return (
    <main className="relative min-h-[100svh] overflow-hidden bg-[#2a0b0c]">
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;800&display=swap"
        precedence="default"
      />
      {/* wide screens: a blurred, darkened copy of the photo fills the sides */}
      <div
        aria-hidden
        className="absolute inset-0 scale-110 bg-cover bg-center blur-md brightness-[0.5]"
        style={{ backgroundImage: `url("${cfg.bg}")` }}
      />
      {/* the photo itself, full height of the phone-width column */}
      <div
        aria-hidden
        className="absolute inset-y-0 left-1/2 w-full max-w-[460px] -translate-x-1/2 bg-cover bg-[position:center_top]"
        style={{ backgroundImage: `url("${cfg.bg}")` }}
      />

      <div className="relative mx-auto flex min-h-[100svh] w-full max-w-[460px] flex-col justify-end px-4 pb-6 pt-[30vh]">
        {/* logo in a white arch */}
        <div className="relative z-10 mx-auto -mb-1 flex h-[96px] w-[70%] max-w-[320px] items-end justify-center rounded-t-full bg-white px-6 pb-1.5 shadow-[0_-6px_20px_rgba(0,0,0,0.15)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={cfg.logo}
            alt="Call My Tailor — For Doorstep Tailoring"
            className="h-auto max-h-[78px] w-auto max-w-full"
          />
        </div>

        {/* framed panel with the buttons */}
        <div className="rounded-[26px] border-[6px] border-white bg-black/35 px-2.5 py-3 shadow-2xl backdrop-blur-[3px] sm:px-3.5 sm:py-4">
          <ul className="space-y-2.5">
            {cfg.links.map((l, i) => {
              const external = /^https?:\/\//i.test(l.url);
              const linkProps = external ? { target: "_blank", rel: "noopener noreferrer" } : {};
              return (
                <li key={i}>
                  {l.image ? (
                    <a
                      href={l.url}
                      {...linkProps}
                      aria-label={`${l.title}${l.subtitle ? ` — ${l.subtitle}` : ""}`}
                      className="block rounded-full outline-none transition-transform focus-visible:ring-2 focus-visible:ring-white active:scale-[0.98] sm:hover:-translate-y-0.5"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={l.image}
                        alt=""
                        width={821}
                        height={150}
                        className="block h-auto w-full drop-shadow-[0_6px_10px_rgba(0,0,0,0.35)]"
                      />
                    </a>
                  ) : (
                    <a
                      href={l.url}
                      {...linkProps}
                      className="group flex items-center overflow-hidden rounded-full border border-[#c9a45c]/70 bg-[linear-gradient(90deg,#fbf3e3_0%,#f4e6c9_74%,#8d1418_86%,#5c0a0d_100%)] py-1.5 pl-1.5 pr-2 shadow-[0_6px_14px_rgba(0,0,0,0.35)] outline-none transition-transform focus-visible:ring-2 focus-visible:ring-white active:scale-[0.98] sm:hover:-translate-y-0.5"
                    >
                      <span
                        className={`grid h-[52px] w-[52px] shrink-0 place-items-center rounded-full text-white shadow-[inset_0_-3px_6px_rgba(0,0,0,0.25),0_2px_4px_rgba(0,0,0,0.3)] ring-2 ring-[#c9a45c]/60 ${
                          BADGE[l.icon] ?? "bg-[radial-gradient(circle_at_35%_30%,#b3262b,#6d0b0f)]"
                        }`}
                      >
                        <Glyph icon={l.icon} />
                      </span>
                      <span aria-hidden className="mx-3 h-9 w-px shrink-0 bg-[#7a1a1d]/30" />
                      <span className="min-w-0 flex-1 leading-tight">
                        <span style={{ fontFamily: SERIF }} className="block truncate text-[19px] font-extrabold text-[#1c1212]">
                          {l.title}
                        </span>
                        {l.subtitle && <span className="mt-0.5 block truncate text-[12px] text-[#3a2c2c]">{l.subtitle}</span>}
                      </span>
                      <span className="ml-2 grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-[#e2c27a] text-[#f3d68c]">
                        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                          <path d="m9 6 6 6-6 6" />
                        </svg>
                      </span>
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </main>
  );
}
