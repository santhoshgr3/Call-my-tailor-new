import Link from "next/link";
import { BagIcon } from "@/components/ui/BagIcon";
import { productPath } from "@/lib/product-url";
import { formatINR } from "@/lib/money";
import type { ProductCard as TCard } from "@/lib/catalog";
import { AddToCartButton } from "./AddToCartButton";

export function ProductCard({
  p,
  compact = false,
  catalog = false,
}: {
  p: TCard;
  compact?: boolean;
  /** category-page card: on phones it sits edge to edge with a one-line name and a dark price (old site look) */
  catalog?: boolean;
}) {
  const img = p.images[0]?.url || "/img/placeholder.svg";
  const hover = p.images[1]?.url;
  return (
    <div
      className={`group relative flex min-w-0 flex-col bg-white transition-shadow hover:shadow-pop ${
        catalog ? "border-b border-r border-line lg:border" : "border border-line"
      }`}
    >
      {p.isNewArrival && (
        <span className="absolute left-0 top-3 z-10 bg-brand px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
          New
        </span>
      )}
      <Link href={productPath(p.slug, p.categories)} className="relative block overflow-hidden">
        <span className="block aspect-[3/4] w-full bg-soft">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={img}
            alt={p.images[0]?.alt || p.name}
            loading="lazy"
            className="h-full w-full object-cover transition-opacity duration-300"
          />
          {hover && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={hover}
              alt=""
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            />
          )}
        </span>
      </Link>

      {!compact && (
        <div className="pointer-events-none absolute right-2 top-3 z-10 flex flex-col gap-1 opacity-0 transition-opacity duration-300 group-hover:pointer-events-auto group-hover:opacity-100">
          <AddToCartButton
            product={{ productId: p.id, slug: p.slug, name: p.name, price: p.price, image: img }}
            className="grid h-8 w-8 place-items-center bg-brand-dark text-sm text-white transition-colors hover:bg-brand"
            label={<BagIcon />}
          />
          <button
            type="button"
            aria-label="Add to wishlist"
            className="grid h-8 w-8 place-items-center bg-brand-dark text-sm text-white transition-colors hover:bg-brand"
          >
            ♡
          </button>
          <button
            type="button"
            aria-label="Compare"
            className="grid h-8 w-8 place-items-center bg-brand-dark text-sm text-white transition-colors hover:bg-brand"
          >
            ⇄
          </button>
          <Link
            href={productPath(p.slug, p.categories)}
            aria-label="Quick view"
            className="grid h-8 w-8 place-items-center bg-brand-dark text-sm text-white transition-colors hover:bg-brand"
          >
            👁
          </Link>
        </div>
      )}

      <div className={`flex flex-1 flex-col gap-1 ${catalog ? "px-2.5 py-2 lg:p-3" : "p-3"}`}>
        <Link
          href={productPath(p.slug, p.categories)}
          className={`text-[13px] font-semibold leading-snug text-brand-dark hover:text-brand ${
            catalog
              ? "line-clamp-1 max-lg:text-[13px] max-lg:font-normal max-lg:text-muted lg:line-clamp-2"
              : "line-clamp-2"
          }`}
        >
          {p.name}
        </Link>
        <div className="flex flex-wrap items-center gap-x-2">
          <span
            className={`text-[15px] font-bold ${catalog ? "text-brand max-lg:text-[14px] max-lg:text-ink" : "text-brand"}`}
          >
            {formatINR(p.price)}
          </span>
          {p.oldPrice && p.oldPrice > p.price ? (
            <span className="text-xs text-faint line-through">{formatINR(p.oldPrice)}</span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** Category list view: picture on the left, name and price on the right. */
export function ProductListRow({ p }: { p: TCard }) {
  const img = p.images[0]?.url || "/img/placeholder.svg";
  return (
    <div className="flex min-w-0 gap-3 border-b border-line bg-white py-3 sm:gap-5">
      <Link href={productPath(p.slug, p.categories)} className="block w-[38%] max-w-[220px] shrink-0 overflow-hidden">
        <span className="block aspect-[3/4] w-full bg-soft">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img} alt={p.images[0]?.alt || p.name} loading="lazy" className="h-full w-full object-cover" />
        </span>
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-2 py-1">
        <Link href={productPath(p.slug, p.categories)} className="line-clamp-3 text-[13px] text-ink hover:text-brand">
          {p.name}
        </Link>
        <div className="flex flex-wrap items-center gap-x-2">
          <span className="text-[14px] font-bold text-ink">{formatINR(p.price)}</span>
          {p.oldPrice && p.oldPrice > p.price ? (
            <span className="text-xs text-faint line-through">{formatINR(p.oldPrice)}</span>
          ) : null}
        </div>
        <Link
          href={productPath(p.slug, p.categories)}
          className="mt-auto w-fit bg-brand px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-white hover:bg-brand-hover"
        >
          View &amp; Order
        </Link>
      </div>
    </div>
  );
}

/**
 * Home-page carousel card — matches the original site: image, a hover strip of
 * action icons, a light-grey footer with the product name and a bold red price.
 */
export function RailCard({ p }: { p: TCard }) {
  const img = p.images[0]?.url || "/img/placeholder.svg";
  const hover = p.images[1]?.url;
  return (
    <div className="group relative flex w-full flex-col bg-white">
      {p.isNewArrival && (
        <span className="absolute left-0 top-3 z-20 bg-brand px-2.5 py-1 text-[10px] font-bold uppercase leading-none tracking-wide text-white shadow">
          New
        </span>
      )}
      <Link href={productPath(p.slug, p.categories)} className="relative block overflow-hidden">
        <span className="block aspect-[3/4] w-full bg-soft">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={img}
            alt={p.images[0]?.alt || p.name}
            loading="lazy"
            className="h-full w-full object-cover"
          />
          {hover && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={hover}
              alt=""
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            />
          )}
        </span>
      </Link>

      {/* hover action strip */}
      <div className="pointer-events-none absolute left-3 top-1/2 z-10 flex -translate-y-1/2 flex-col gap-1 opacity-0 transition-opacity duration-300 group-hover:pointer-events-auto group-hover:opacity-100">
        <RailAction p={p} img={img} />
        <Link
          href={productPath(p.slug, p.categories)}
          aria-label="Quick view"
          className="grid h-9 w-9 place-items-center bg-brand-dark text-white transition-colors hover:bg-brand"
        >
          👁
        </Link>
      </div>

      <div className="bg-soft px-3 py-3 text-center">
        <Link
          href={productPath(p.slug, p.categories)}
          className="line-clamp-1 text-[13px] font-semibold text-brand-dark hover:text-brand"
        >
          {p.name}
        </Link>
        <p className="mt-1 text-[15px] font-bold text-brand">{formatINR(p.price)}</p>
      </div>
    </div>
  );
}

function RailAction({ p, img }: { p: TCard; img: string }) {
  return (
    <AddToCartButton
      product={{ productId: p.id, slug: p.slug, name: p.name, price: p.price, image: img }}
      className="grid h-9 w-9 place-items-center bg-brand-dark text-white transition-colors hover:bg-brand"
      label={<BagIcon className="h-5 w-5" />}
    />
  );
}
