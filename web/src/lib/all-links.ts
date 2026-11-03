import { getSetting, getSiteConfig } from "./settings";

export const ALL_LINKS_KEY = "all_links";

export const ALL_LINKS_ICONS = [
  "website",
  "home",
  "instagram",
  "facebook",
  "youtube",
  "gallery",
  "whatsapp",
  "linkedin",
  "pinterest",
  "phone",
] as const;
export type AllLinksIcon = (typeof ALL_LINKS_ICONS)[number];

export type AllLink = { title: string; subtitle: string; url: string; icon: AllLinksIcon };
export type AllLinksConfig = { bg: string; links: AllLink[] };

export const ALL_LINKS_DEFAULT_BG = "/img/be4463f5d2bf2804.jpg";

/** Saved config, or a default built from the site's social links. */
export async function getAllLinks(): Promise<AllLinksConfig> {
  const saved = await getSetting<Partial<AllLinksConfig> | null>(ALL_LINKS_KEY, null);
  if (saved?.links?.length) return { bg: saved.bg || ALL_LINKS_DEFAULT_BG, links: saved.links };
  const s = (await getSiteConfig()).socials ?? {};
  return {
    bg: saved?.bg || ALL_LINKS_DEFAULT_BG,
    links: [
      { title: "Website", subtitle: "Explore Our Collections", url: "/", icon: "website" },
      { title: "Book Home Visit", subtitle: "Get Measured & Fabric Selection", url: "/book-visit", icon: "home" },
      { title: "Instagram", subtitle: "Latest Designs & Reels", url: s.instagram || "https://www.instagram.com/doorstep_tailor_drapper", icon: "instagram" },
      { title: "Facebook", subtitle: "Updates, Offers & More", url: s.facebook || "https://www.facebook.com/share/1GeVVaWS33/", icon: "facebook" },
      { title: "YouTube", subtitle: "Videos, Collections & Styling Tips", url: s.youtube || "https://www.youtube.com/@callmytailor9266", icon: "youtube" },
      { title: "Client Gallery", subtitle: "Real Clients. Real Stories.", url: "/gallery", icon: "gallery" },
    ],
  };
}
