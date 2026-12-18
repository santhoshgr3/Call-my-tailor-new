import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import { getProductBySlug } from "@/lib/catalog";
import { productPath } from "@/lib/product-url";
import { ProductPageContent, productMetadata } from "@/components/product/ProductPageContent";

/** Old-style product links: send them to the category URL (/suit-blazer/<product>) so each product has one address. */
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  return productMetadata((await params).slug);
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p || !p.isActive) notFound();
  const target = productPath(p.slug, p.categories);
  if (!target.startsWith("/product/")) permanentRedirect(target);
  return <ProductPageContent slug={slug} />;
}
