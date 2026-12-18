/** Product URLs carry the category: /suit-blazer/ocean-slate-blue-chalk-stripe (better for tracking). */
type CatRef = { category: { slug: string; parent?: { slug: string } | null } };

export function productPath(slug: string, categories?: CatRef[] | null): string {
  const c = categories?.[0]?.category;
  if (!c) return `/product/${slug}`;
  return `/${c.parent?.slug ?? c.slug}/${slug}`;
}
