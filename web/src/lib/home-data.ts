import { unstable_cache } from "next/cache";
import { db } from "./db";
import { PRODUCT_CARD_SELECT, getRail, type ProductCard } from "./catalog";
import { getSiteConfig, DEFAULT_TRENDING } from "./settings";

export type HomeData = {
  slides: { id: string; imageUrl: string; headline: string | null; link: string | null }[];
  promos: {
    id: string;
    imageUrl: string;
    title: string | null;
    subtitle: string | null;
    buttonLabel: string | null;
    link: string | null;
  }[];
  rails: { best: ProductCard[]; fresh: ProductCard[]; rated: ProductCard[] };
  brands: { id: string; name: string; logoUrl: string }[];
  testimonials: {
    id: string;
    name: string;
    role: string | null;
    text: string;
    videoUrl: string | null;
  }[];
  posts: { id: string; slug: string; title: string; excerpt: string | null; coverImage: string | null }[];
  trendingTabs: { label: string; items: ProductCard[] }[];
  specThumbs: { title: string; slug: string; image: string }[];
  orderCats: { label: string; slug: string; image: string }[];
};

const PLACEHOLDER = "/img/placeholder.svg";

/** What the "All" tab shows when it has no products of its own: suits, ethnic wear and kurtas in turn. */
const ALL_MIX = ["suit-blazer", "ethnic-wear", "kurta"];
function mixed(defs: { label: string; slug: string }[], lists: ProductCard[][]): ProductCard[] {
  const chosen = lists.filter((_, i) => ALL_MIX.includes(defs[i].slug));
  const from = chosen.some((l) => l.length) ? chosen : lists;
  const seen = new Set<string>();
  const out: ProductCard[] = [];
  for (let n = 0; n < 10; n++) {
    for (const list of from) {
      const p = list[n];
      if (!p || seen.has(p.id)) continue;
      seen.add(p.id);
      out.push(p);
    }
  }
  return out.slice(0, 15);
}

async function loadHomeData(): Promise<HomeData> {
  const site = await getSiteConfig();

  // one query for the whole category tree
  const allCats = await db.category.findMany({
    select: { id: true, slug: true, parentId: true },
  });
  const idBySlug = new Map(allCats.map((c) => [c.slug, c.id]));
  const kidsByParent = new Map<string, string[]>();
  for (const c of allCats) {
    if (c.parentId) {
      const arr = kidsByParent.get(c.parentId) ?? [];
      arr.push(c.id);
      kidsByParent.set(c.parentId, arr);
    }
  }
  const treeIds = (slug: string): string[] => {
    const id = idBySlug.get(slug);
    if (!id) return [];
    return [id, ...(kidsByParent.get(id) ?? [])];
  };

  const trendingDefs = site.trending_categories?.length
    ? site.trending_categories
    : DEFAULT_TRENDING;

  // categories that need a representative thumbnail
  const thumbSlugs = new Set<string>();
  for (const s of site.specializations ?? []) thumbSlugs.add(s.slug);
  for (const o of site.order_by_category ?? []) thumbSlugs.add(o.slug.split("/").pop()!);
  const thumbCatIds = [...thumbSlugs].map((s) => idBySlug.get(s)).filter(Boolean) as string[];

  const [slides, promos, best, fresh, rated, brands, testimonials, posts, thumbRows, ...trending] =
    await Promise.all([
      db.heroSlide.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
      db.promoBanner.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        take: 2,
      }),
      getRail("best", 10),
      getRail("new", 10),
      getRail("rating", 10),
      db.fabricBrand.findMany({ where: { isActive: true, logoUrl: { not: "" } }, orderBy: { sortOrder: "asc" } }),
      db.testimonial.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
      db.blogPost.findMany({
        where: { isPublished: true },
        orderBy: { publishedAt: "desc" },
        take: 3,
      }),
      // one query: images for products in every "thumbnail" category
      db.product.findMany({
        where: {
          isActive: true,
          hasImage: true,
          categories: { some: { categoryId: { in: thumbCatIds } } },
        },
        orderBy: [{ isBestSeller: "desc" }, { createdAt: "desc" }],
        take: 400,
        select: {
          images: { take: 1, orderBy: { sortOrder: "asc" }, select: { url: true } },
          categories: { select: { categoryId: true } },
        },
      }),
      ...trendingDefs.map((t) =>
        db.product.findMany({
          where: {
            isActive: true,
            categories: { some: { categoryId: { in: treeIds(t.slug) } } },
          },
          orderBy: [{ hasImage: "desc" }, { isBestSeller: "desc" }, { createdAt: "desc" }],
          take: 10,
          select: PRODUCT_CARD_SELECT,
        }),
      ),
    ]);

  // first image seen per category id
  const imagesByCatId = new Map<string, string[]>();
  for (const row of thumbRows) {
    const url = row.images[0]?.url;
    if (!url) continue;
    for (const c of row.categories) {
      const list = imagesByCatId.get(c.categoryId) ?? [];
      if (list.length < 12) list.push(url);
      imagesByCatId.set(c.categoryId, list);
    }
  }
  // Prefer a photo no other tile in the same group already uses, so neighbouring tiles differ.
  const usedThumbs = new Set<string>();
  const thumbFor = (slug: string) => {
    const id = idBySlug.get(slug);
    const list = (id && imagesByCatId.get(id)) || [];
    const pick = list.find((u) => !usedThumbs.has(u)) ?? list[0];
    if (!pick) return PLACEHOLDER;
    usedThumbs.add(pick);
    return pick;
  };

  return {
    slides: slides.map((s) => ({
      id: s.id,
      imageUrl: s.imageUrl,
      headline: s.headline,
      link: s.link,
    })),
    promos: promos.map((b) => ({
      id: b.id,
      imageUrl: b.imageUrl,
      title: b.title,
      subtitle: b.subtitle,
      buttonLabel: b.buttonLabel,
      link: b.link,
    })),
    rails: { best, fresh, rated },
    brands: brands.map((b) => ({ id: b.id, name: b.name, logoUrl: b.logoUrl })),
    testimonials: testimonials.map((t) => ({
      id: t.id,
      name: t.name,
      role: t.role,
      text: t.text,
      videoUrl: t.videoUrl,
    })),
    posts: posts.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      excerpt: p.excerpt,
      coverImage: p.coverImage,
    })),
    trendingTabs: trendingDefs.map((t, i) => ({ label: t.label, items: trending[i].length || t.label.trim().toLowerCase() !== "all" ? trending[i] : mixed(trendingDefs, trending) })),
    specThumbs: (site.specializations ?? []).map((s) => ({
      ...s,
      image:
        s.image && !s.image.includes("placeholder") ? s.image : thumbFor(s.slug),
    })),
    orderCats: (site.order_by_category ?? []).map((o) => ({
      ...o,
      image:
        o.image && !o.image.includes("placeholder")
          ? o.image
          : thumbFor(o.slug.split("/").pop()!),
    })),
  };
}

export const getHomeData = unstable_cache(loadHomeData, ["home-data-v3"], {
  revalidate: 120,
  tags: ["catalog", "home"],
});
