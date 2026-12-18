import { unstable_cache } from "next/cache";
import { db } from "./db";
import type { Prisma } from "@prisma/client";

export const PRODUCT_CARD_SELECT = {
  id: true,
  slug: true,
  name: true,
  price: true,
  oldPrice: true,
  rating: true,
  ratingCount: true,
  soldCount: true,
  stockStatus: true,
  isNewArrival: true,
  isBestSeller: true,
  images: { orderBy: { sortOrder: "asc" }, take: 2, select: { url: true, alt: true } },
  categories: {
    orderBy: { categoryId: "asc" },
    take: 1,
    select: { category: { select: { slug: true, parent: { select: { slug: true } } } } },
  },
} satisfies Prisma.ProductSelect;

export type ProductCard = Prisma.ProductGetPayload<{ select: typeof PRODUCT_CARD_SELECT }>;

export type MenuNode = {
  id: string;
  slug: string;
  name: string;
  href: string;
  children: MenuNode[];
};

export const getMenuTree = unstable_cache(
  _getMenuTree,
  ["menu-tree"],
  { revalidate: 300, tags: ["catalog"] },
);

async function _getMenuTree(): Promise<MenuNode[]> {
  let cats: { id: string; slug: string; name: string; parentId: string | null }[] = [];
  try {
    cats = await db.category.findMany({
      where: { isActive: true, showInMenu: true },
      orderBy: { sortOrder: "asc" },
      select: { id: true, slug: true, name: true, parentId: true },
    });
  } catch {
    return [];
  }
  const bySlug = new Map<string, string>(cats.map((c) => [c.id, c.slug]));
  const roots: MenuNode[] = [];
  const nodeById = new Map<string, MenuNode>();
  for (const c of cats) {
    nodeById.set(c.id, { id: c.id, slug: c.slug, name: c.name, href: `/${c.slug}`, children: [] });
  }
  for (const c of cats) {
    const node = nodeById.get(c.id)!;
    if (c.parentId && nodeById.has(c.parentId)) {
      const parentSlug = bySlug.get(c.parentId)!;
      node.href = `/${parentSlug}/${c.slug}`;
      nodeById.get(c.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

export async function getAllCategoriesFlat() {
  return db.category.findMany({
    orderBy: [{ sortOrder: "asc" }],
    select: { id: true, slug: true, name: true, parentId: true },
  });
}

export async function resolveCategory(slugs: string[]) {
  const leaf = slugs[slugs.length - 1];
  try {
    const cat = await db.category.findUnique({
      where: { slug: leaf },
      include: {
        parent: true,
        children: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
      },
    });
    if (!cat || !cat.isActive) return null;
    return cat;
  } catch {
    return null;
  }
}

export type SortKey =
  | "default"
  | "name-asc"
  | "name-desc"
  | "price-asc"
  | "price-desc"
  | "rating-desc";

const SORT_MAP: Record<SortKey, Prisma.ProductOrderByWithRelationInput[]> = {
  default: [{ hasImage: "desc" }, { isBestSeller: "desc" }, { createdAt: "desc" }],
  "name-asc": [{ hasImage: "desc" }, { name: "asc" }],
  "name-desc": [{ hasImage: "desc" }, { name: "desc" }],
  "price-asc": [{ hasImage: "desc" }, { price: "asc" }],
  "price-desc": [{ hasImage: "desc" }, { price: "desc" }],
  "rating-desc": [{ hasImage: "desc" }, { rating: "desc" }, { ratingCount: "desc" }],
};

export const MANUFACTURER_CANONICAL: Record<string, string> = {
  RAYMOND: "Raymond",
  VIMAL: "Vimal",
  GRASIM: "Grasim",
  GRADO: "Grado",
  "J. HAMSTEAD": "J.Hampstead",
  "J.HAMSTEAD": "J.Hampstead",
  MISTAIR: "Mistair",
  "SIYARAM'S": "Siyaram's",
  SIYARAMS: "Siyaram's",
  "LINEN CLUB": "Linen Club",
  "MARK PEANNI": "Mark Peanni",
  CADINI: "Cadini",
  "DON & JULIO": "Don & Julio",
};

async function resolveCategoryIds(categoryId: string, includeDescendants: boolean) {
  let categoryIds = [categoryId];
  if (includeDescendants) {
    const kids = await db.category.findMany({
      where: { parentId: categoryId },
      select: { id: true },
    });
    categoryIds = [categoryId, ...kids.map((k) => k.id)];
  }
  return categoryIds;
}

export async function getCategoryFacets(categoryId: string, includeDescendants = true) {
  const categoryIds = await resolveCategoryIds(categoryId, includeDescendants);
  const baseWhere: Prisma.ProductWhereInput = {
    isActive: true,
    categories: { some: { categoryId: { in: categoryIds } } },
  };

  try {
    const [brandSpecs, weaveCount] = await Promise.all([
      db.productSpec.findMany({
        where: { key: "Fabric Brand", product: baseWhere },
        select: { value: true },
      }),
      db.productSpec.count({ where: { key: "Fabric Weave", product: baseWhere } }),
    ]);

    const counts = new Map<string, number>();
    for (const s of brandSpecs) {
      const canonical = MANUFACTURER_CANONICAL[s.value.trim().toUpperCase()];
      if (!canonical) continue;
      counts.set(canonical, (counts.get(canonical) ?? 0) + 1);
    }
    const manufacturers = Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name));

    return { manufacturers, weaveCount };
  } catch {
    return { manufacturers: [], weaveCount: 0 };
  }
}

export async function getCategoryProducts(opts: {
  categoryId: string;
  includeDescendants?: boolean;
  page?: number;
  perPage?: number;
  sort?: SortKey;
  minPrice?: number;
  maxPrice?: number;
  q?: string;
  manufacturer?: string;
  weaveOnly?: boolean;
}) {
  const { categoryId, includeDescendants = true } = opts;
  const page = Math.max(1, opts.page ?? 1);
  const perPage = opts.perPage ?? 15;
  const sort = opts.sort ?? "default";

  const categoryIds = await resolveCategoryIds(categoryId, includeDescendants);

  const where: Prisma.ProductWhereInput = {
    isActive: true,
    categories: { some: { categoryId: { in: categoryIds } } },
  };
  if (opts.minPrice != null || opts.maxPrice != null) {
    where.price = {};
    if (opts.minPrice != null) where.price.gte = opts.minPrice;
    if (opts.maxPrice != null) where.price.lte = opts.maxPrice;
  }
  if (opts.q) {
    where.name = { contains: opts.q, mode: "insensitive" };
  }
  if (opts.manufacturer) {
    const variants = Object.entries(MANUFACTURER_CANONICAL)
      .filter(([, canonical]) => canonical === opts.manufacturer)
      .map(([raw]) => raw);
    where.specs = { some: { key: "Fabric Brand", value: { in: variants, mode: "insensitive" } } };
  }
  if (opts.weaveOnly) {
    where.specs = { ...(where.specs as object), some: { key: "Fabric Weave" } };
  }

  const [total, items, priceAgg] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where,
      orderBy: SORT_MAP[sort],
      skip: (page - 1) * perPage,
      take: perPage,
      select: PRODUCT_CARD_SELECT,
    }),
    db.product.aggregate({
      where: { isActive: true, categories: { some: { categoryId: { in: categoryIds } } } },
      _min: { price: true },
      _max: { price: true },
    }),
  ]);

  return {
    items,
    total,
    page,
    perPage,
    pages: Math.max(1, Math.ceil(total / perPage)),
    priceRange: { min: priceAgg._min.price ?? 0, max: priceAgg._max.price ?? 0 },
  };
}

export async function getProductBySlug(slug: string) {
  try {
    return await db.product.findUnique({
      where: { slug },
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        specs: { orderBy: { sortOrder: "asc" } },
        options: {
          orderBy: { sortOrder: "asc" },
          include: { values: { orderBy: { sortOrder: "asc" } } },
        },
        categories: { orderBy: { categoryId: "asc" }, include: { category: { include: { parent: true } } } },
        reviews: { where: { isApproved: true }, orderBy: { createdAt: "desc" } },
      },
    });
  } catch {
    return null;
  }
}

/** Admin-chosen related products (by id), in the chosen order; empty when none are set. */
export async function getChosenRelated(relatedIdsJson: string | null | undefined, take = 20) {
  let ids: string[] = [];
  try {
    const v = JSON.parse(relatedIdsJson || "[]");
    if (Array.isArray(v)) ids = v.filter((x) => typeof x === "string").slice(0, take);
  } catch {
    /* ignore */
  }
  if (!ids.length) return [];
  try {
    const rows = await db.product.findMany({
      where: { id: { in: ids }, isActive: true },
      select: PRODUCT_CARD_SELECT,
    });
    const byId = new Map(rows.map((r) => [r.id, r]));
    return ids.map((id) => byId.get(id)).filter((r): r is NonNullable<typeof r> => !!r);
  } catch {
    return [];
  }
}

export async function getRelatedProducts(productId: string, categoryIds: string[], take = 10) {
  try {
    return await db.product.findMany({
      where: {
        isActive: true,
        id: { not: productId },
        categories: { some: { categoryId: { in: categoryIds } } },
      },
      orderBy: [{ hasImage: "desc" }, { isBestSeller: "desc" }, { createdAt: "desc" }],
      take,
      select: PRODUCT_CARD_SELECT,
    });
  } catch {
    return [];
  }
}

export async function getRail(kind: "best" | "new" | "rating" | "featured" | "trending", take = 12) {
  const where: Prisma.ProductWhereInput = { isActive: true };
  const orderBy: Prisma.ProductOrderByWithRelationInput[] = [
    { hasImage: "desc" },
    { createdAt: "desc" },
  ];
  if (kind === "best") where.isBestSeller = true;
  if (kind === "new") where.isNewArrival = true;
  if (kind === "featured") where.isFeatured = true;
  if (kind === "trending") where.isTrending = true;
  if (kind === "rating") {
    where.rating = { gt: 0 };
    orderBy.unshift({ rating: "desc" });
  }
  try {
    const items = await db.product.findMany({ where, orderBy, take, select: PRODUCT_CARD_SELECT });
    if (items.length === 0) {
      return db.product.findMany({
        where: { isActive: true },
        orderBy: [{ hasImage: "desc" }, { isBestSeller: "desc" }, { createdAt: "desc" }],
        take,
        select: PRODUCT_CARD_SELECT,
      });
    }
    return items;
  } catch {
    return [];
  }
}

export async function searchProducts(q: string, page = 1, perPage = 24) {
  const term = q.trim();
  if (!term) return { items: [], total: 0, page, pages: 1 };
  const where: Prisma.ProductWhereInput = {
    isActive: true,
    OR: [
      { name: { contains: term } },
      { description: { contains: term } },
      { sku: { contains: term } },
    ],
  };
  try {
    const [total, items] = await Promise.all([
      db.product.count({ where }),
      db.product.findMany({
        where,
        orderBy: [{ hasImage: "desc" }, { isBestSeller: "desc" }, { name: "asc" }],
        skip: (page - 1) * perPage,
        take: perPage,
        select: PRODUCT_CARD_SELECT,
      }),
    ]);
    return { items, total, page, pages: Math.max(1, Math.ceil(total / perPage)) };
  } catch {
    return { items: [], total: 0, page, pages: 1 };
  }
}
