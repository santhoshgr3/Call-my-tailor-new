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

/** A button: shown as its uploaded image when `image` is set, otherwise drawn from title/subtitle/icon. */
export type AllLink = { title: string; subtitle: string; url: string; icon: AllLinksIcon; image?: string };
export type AllLinksConfig = { bg: string; logo: string; links: AllLink[] };

const A = "/img/all-links";
export const ALL_LINKS_DEFAULT_BG = `${A}/photo.webp`;
export const ALL_LINKS_DEFAULT_LOGO = `${A}/logo.webp`;

/** Saved config, or the default (the supplied artwork) with the site's social links. */
export async function getAllLinks(): Promise<AllLinksConfig> {
  const saved = await getSetting<Partial<AllLinksConfig> | null>(ALL_LINKS_KEY, null);
  const bg = saved?.bg || ALL_LINKS_DEFAULT_BG;
  const logo = saved?.logo || ALL_LINKS_DEFAULT_LOGO;
  if (saved?.links?.length) return { bg, logo, links: saved.links };
  const s = (await getSiteConfig()).socials ?? {};
  return {
    bg,
    logo,
    links: [
      { title: "Website", subtitle: "Explore Our Collections", url: "/", icon: "website", image: `${A}/btn-website.webp` },
      { title: "Book Home Visit", subtitle: "Get Measured & Fabric Selection", url: "/book-visit", icon: "home", image: `${A}/btn-home-visit.webp` },
      { title: "Instagram", subtitle: "Latest Designs & Reels", url: s.instagram || "https://www.instagram.com/doorstep_tailor_drapper", icon: "instagram", image: `${A}/btn-instagram.webp` },
      { title: "Facebook", subtitle: "Updates, Offers & More", url: s.facebook || "https://www.facebook.com/share/1GeVVaWS33/", icon: "facebook", image: `${A}/btn-facebook.webp` },
      { title: "YouTube", subtitle: "Videos, Collections & Styling Tips", url: s.youtube || "https://www.youtube.com/@callmytailor9266", icon: "youtube", image: `${A}/btn-youtube.webp` },
      { title: "Client Gallery", subtitle: "Real Clients. Real Stories.", url: "/gallery", icon: "gallery", image: `${A}/btn-gallery.webp` },
    ],
  };
}
