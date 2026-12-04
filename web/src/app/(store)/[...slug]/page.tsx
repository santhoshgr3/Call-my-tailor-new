import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { resolveCategory, getCategoryProducts, getCategoryFacets, type SortKey } from "@/lib/catalog";
import { ProductCard, ProductListRow } from "@/components/product/ProductCard";
import { Pagination } from "@/components/catalog/Pagination";
import { SortSelect } from "@/components/catalog/SortSelect";
import { PriceRangeSlider } from "@/components/catalog/PriceRangeSlider";
import { pageTitle } from "@/lib/seo";
import { dbStatus } from "@/lib/health";
import { SetupNotice } from "@/components/SetupNotice";
import { LegacyPage, isLegacyHtml } from "@/components/legacy/LegacyPage";

async function safeInfoPage(slug: string) {
  try {
    return await db.infoPage.findUnique({ where: { slug, isPublished: true } });
  } catch {
    return null;
  }
}

type Params = { slug: string[] };
type Search = { [k: string]: string | string[] | undefined };

async function loadCategory(slug: string[]) {
  if (slug.length > 2) return null;
  const cat = await resolveCategory(slug);
  if (!cat) return null;
  // verify parent path if 2 segments
  if (slug.length === 2 && cat.parent?.slug !== slug[0]) return null;
  return cat;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const cat = await loadCategory(slug);
  if (cat) {
    return {
      title: pageTitle(cat.metaTitle || cat.name),
      description: cat.metaDescription || undefined,
    };
  }
  const page = await safeInfoPage(slug[0]);
  if (page) {
    return { title: pageTitle(page.metaTitle || page.title), description: page.metaDescription || undefined };
  }
  return { title: "Call My Tailor" };
}

export default async function CatchAllPage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<Search>;
}) {
  const { slug } = await params;
  const sp = await searchParams;

  const status = await dbStatus();
  if (status !== "ok") return <SetupNotice status={status} />;

  const cat = await loadCategory(slug);

  if (cat) return <CategoryView cat={cat} sp={sp} basePath={"/" + slug.join("/")} />;

  if (slug.length === 1) {
    const page = await safeInfoPage(slug[0]);
    if (page && isLegacyHtml(page.contentHtml)) return <LegacyPage html={page.contentHtml} />;
    if (page) {
      return (
        <article className="container-cmt py-10">
          <nav className="mb-4 text-xs text-faint">
            <Link href="/" className="hover:text-brand">
              Home
            </Link>{" "}
            / <span className="text-ink">{page.title}</span>
          </nav>
          <h1 className="mb-6 text-3xl">{page.title}</h1>
          <div
            className="prose-cmt max-w-none text-sm text-muted"
            dangerouslySetInnerHTML={{ __html: page.contentHtml }}
          />
        </article>
      );
    }
  }
  notFound();
}

async function CategoryView({
  cat,
  sp,
  basePath,
}: {
  cat: NonNullable<Awaited<ReturnType<typeof resolveCategory>>>;
  sp: Search;
  basePath: string;
}) {
  const page = Math.max(1, parseInt((sp.page as string) || "1", 10) || 1);
  const sort = ((sp.sort as string) || "default") as SortKey;
  const perPage = [15, 25, 50, 75, 100].includes(Number(sp.show)) ? Number(sp.show) : 15;
  const minPrice = sp.min ? Number(sp.min) : undefined;
  const maxPrice = sp.max ? Number(sp.max) : undefined;
  const q = (sp.q as string) || "";
  const manufacturer = (sp.mfr as string) || "";
  const weaveOnly = sp.weave === "1";
  const cols = [2, 3, 4, 5].includes(Number(sp.cols)) ? Number(sp.cols) : 4;
  const listView = sp.view === "list";

  // "More Category" on phones: this category's sub-categories, else its sister categories
  const moreCats = cat.children.length
    ? cat.children.map((c) => ({ name: c.name, href: `/${cat.slug}/${c.slug}` }))
    : await db.category
        .findMany({
          where: { isActive: true, parentId: cat.parentId ?? null, NOT: { id: cat.id } },
          orderBy: { sortOrder: "asc" },
          select: { name: true, slug: true },
        })
        .then((r) => r.map((c) => ({ name: c.name, href: cat.parent ? `/${cat.parent.slug}/${c.slug}` : `/${c.slug}` })))
        .catch(() => []);

  const [result, facets] = await Promise.all([
    getCategoryProducts({
      categoryId: cat.id,
      page,
      perPage,
      sort,
      minPrice,
      maxPrice,
      q: q || undefined,
      manufacturer: manufacturer || undefined,
      weaveOnly: weaveOnly || undefined,
    }),
    getCategoryFacets(cat.id),
  ]);

  const makeHref = (p: number) => {
    const params = new URLSearchParams();
    if (sort !== "default") params.set("sort", sort);
    if (perPage !== 15) params.set("show", String(perPage));
    if (minPrice != null) params.set("min", String(minPrice));
    if (maxPrice != null) params.set("max", String(maxPrice));
    if (q) params.set("q", q);
    if (manufacturer) params.set("mfr", manufacturer);
    if (weaveOnly) params.set("weave", "1");
    if (cols !== 4) params.set("cols", String(cols));
    if (listView) params.set("view", "list");
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  const colsHref = (c: number) => {
    const params = new URLSearchParams();
    if (sort !== "default") params.set("sort", sort);
    if (perPage !== 15) params.set("show", String(perPage));
    if (minPrice != null) params.set("min", String(minPrice));
    if (maxPrice != null) params.set("max", String(maxPrice));
    if (q) params.set("q", q);
    if (manufacturer) params.set("mfr", manufacturer);
    if (weaveOnly) params.set("weave", "1");
    if (c !== 4) params.set("cols", String(c));
    if (listView) params.set("view", "list");
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  // same filters, grid or list view (page goes back to 1)
  const viewHref = (list: boolean) => {
    const params = new URLSearchParams();
    if (sort !== "default") params.set("sort", sort);
    if (perPage !== 15) params.set("show", String(perPage));
    if (minPrice != null) params.set("min", String(minPrice));
    if (maxPrice != null) params.set("max", String(maxPrice));
    if (q) params.set("q", q);
    if (manufacturer) params.set("mfr", manufacturer);
    if (weaveOnly) params.set("weave", "1");
    if (cols !== 4) params.set("cols", String(cols));
    if (list) params.set("view", "list");
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  const from = result.total === 0 ? 0 : (page - 1) * perPage + 1;
  const to = Math.min(result.total, page * perPage);

  const gridColsClass: Record<number, string> = {
    2: "grid-cols-2",
    3: "grid-cols-2 sm:grid-cols-3",
    4: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4",
    5: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5",
  };

  return (
    <div className="container-cmt py-4 lg:py-8">
      {/* phones: old-site style title bar */}
      <div className="-mx-[15px] mb-3 flex items-center gap-2 border-b border-line px-3 pb-3 lg:hidden">
        <Link
          href={cat.parent ? `/${cat.parent.slug}` : "/"}
          aria-label="Back"
          className="grid h-9 w-7 shrink-0 place-items-center text-ink"
        >
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M15 4l-8 8 8 8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
        <h1 className="truncate text-xl font-normal text-ink">{cat.name}</h1>
      </div>

      {moreCats.length > 0 && (
        <details className="group mb-4 lg:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-center gap-2 border border-line bg-soft py-3.5 text-[17px] text-ink [&::-webkit-details-marker]:hidden">
            More Category
            <svg viewBox="0 0 24 24" className="h-5 w-5 transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </summary>
          <ul className="border border-t-0 border-line bg-white">
            {moreCats.map((c) => (
              <li key={c.href}>
                <Link href={c.href} className="block border-b border-line px-4 py-2.5 text-[15px] text-muted last:border-0 hover:text-brand">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}

      <nav className="mb-4 hidden text-xs text-faint lg:block">
        <Link href="/" className="hover:text-brand">
          Home
        </Link>
        {cat.parent && (
          <>
            {" / "}
            <Link href={`/${cat.parent.slug}`} className="hover:text-brand">
              {cat.parent.name}
            </Link>
          </>
        )}
        {" / "}
        <span className="text-ink">{cat.name}</span>
      </nav>

      {cat.description && <p className="mb-4 max-w-3xl text-sm text-muted">{cat.description}</p>}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-6">
        {/* sidebar — collapsed behind a "Filters" button on phones so products come first */}
        <input type="checkbox" id="filters-toggle" className="peer hidden" />
        {/* phones: grid/list toggle, SIDEBAR (filters) button and sort, like the old site */}
        <div className="flex items-center gap-3 lg:hidden">
          <div className="flex shrink-0">
            <Link
              href={viewHref(false)}
              aria-label="Grid view"
              className={`grid h-11 w-11 place-items-center ${!listView ? "bg-[#337ab7]" : "bg-[#222]"} text-white`}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
                <rect x="3" y="3" width="8" height="8" rx="1" /><rect x="13" y="3" width="8" height="8" rx="1" />
                <rect x="3" y="13" width="8" height="8" rx="1" /><rect x="13" y="13" width="8" height="8" rx="1" />
              </svg>
            </Link>
            <Link
              href={viewHref(true)}
              aria-label="List view"
              className={`grid h-11 w-11 place-items-center ${listView ? "bg-[#337ab7]" : "bg-[#222]"} text-white`}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
                <rect x="3" y="4" width="4" height="4" rx="1" /><rect x="9" y="4" width="12" height="4" rx="1" />
                <rect x="3" y="10" width="4" height="4" rx="1" /><rect x="9" y="10" width="12" height="4" rx="1" />
                <rect x="3" y="16" width="4" height="4" rx="1" /><rect x="9" y="16" width="12" height="4" rx="1" />
              </svg>
            </Link>
          </div>
          <label
            htmlFor="filters-toggle"
            className="flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded bg-brand px-2.5 text-[13px] uppercase tracking-wider text-white shadow min-[400px]:px-4"
          >
            <span aria-hidden>☰</span> Sidebar
          </label>
          <div className="min-w-0 flex-1">
            <SortSelect sort={sort} perPage={perPage} compact />
          </div>
        </div>
        <aside className="hidden space-y-5 peer-checked:block lg:block">
          <h3 className="border-b-2 border-brand pb-2 text-sm font-bold uppercase">Shop By</h3>

          {cat.children.length > 0 && (
            <div>
              <h4 className="mb-2 border-b border-line pb-2 text-xs font-bold uppercase text-faint">
                Categories
              </h4>
              <ul className="space-y-1 text-sm">
                {cat.parent && (
                  <li>
                    <Link href={`/${cat.parent.slug}`} className="text-muted hover:text-brand">
                      ← All {cat.parent.name}
                    </Link>
                  </li>
                )}
                {cat.children.map((c) => (
                  <li key={c.id}>
                    <Link href={`/${cat.slug}/${c.slug}`} className="text-muted hover:text-brand">
                      {c.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <form className="text-sm" action={basePath}>
            <div className="flex items-center border border-line">
              <input
                type="text"
                name="q"
                defaultValue={q}
                placeholder="Search product..."
                className="w-full px-2 py-1.5 outline-none"
              />
              <button
                type="submit"
                aria-label="Search"
                className="grid h-8 w-9 shrink-0 place-items-center text-muted hover:text-brand"
              >
                🔍
              </button>
            </div>
          </form>

          {facets.weaveCount > 0 && (
            <div>
              <h4 className="mb-2 border-b border-line pb-2 text-xs font-bold uppercase text-faint">
                Fabric Weave
              </h4>
              <Link
                href={weaveOnly ? colsHref(cols) : `${basePath}?weave=1`}
                className="flex items-center justify-between gap-2 text-sm text-muted hover:text-brand"
              >
                <span className="flex items-center gap-2">
                  <input type="checkbox" readOnly checked={weaveOnly} className="accent-brand" />
                  Fabric Weave
                </span>
                <span className="rounded bg-soft px-1.5 py-0.5 text-[11px] text-faint">
                  {facets.weaveCount}
                </span>
              </Link>
            </div>
          )}

          {facets.manufacturers.length > 0 && (
            <div>
              <h4 className="mb-2 border-b border-line pb-2 text-xs font-bold uppercase text-faint">
                Manufacturer
              </h4>
              <ul className="space-y-1.5 text-sm">
                {facets.manufacturers.map((m) => {
                  const active = manufacturer === m.name;
                  const href = active
                    ? colsHref(cols)
                    : `${basePath}?${new URLSearchParams({ mfr: m.name }).toString()}`;
                  return (
                    <li key={m.name}>
                      <Link
                        href={href}
                        className="flex items-center justify-between gap-2 text-muted hover:text-brand"
                      >
                        <span className="flex items-center gap-2">
                          <input type="checkbox" readOnly checked={active} className="accent-brand" />
                          {m.name.toUpperCase()}
                        </span>
                        <span className="rounded bg-soft px-1.5 py-0.5 text-[11px] text-faint">
                          {m.count}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <form className="text-sm" action={basePath}>
            <h4 className="mb-3 border-b border-line pb-2 text-xs font-bold uppercase text-faint">
              Price
            </h4>
            <PriceRangeSlider
              min={result.priceRange.min}
              max={result.priceRange.max}
              low={minPrice ?? result.priceRange.min}
              high={maxPrice ?? result.priceRange.max}
            />
            {sort !== "default" && <input type="hidden" name="sort" value={sort} />}
            {manufacturer && <input type="hidden" name="mfr" value={manufacturer} />}
            {weaveOnly && <input type="hidden" name="weave" value="1" />}
            <button className="btn-outline mt-3 w-full !py-1.5 !text-[11px]">Apply</button>
          </form>

          {(q || manufacturer || weaveOnly || minPrice != null || maxPrice != null) && (
            <Link
              href={basePath}
              className="block w-full bg-soft py-2 text-center text-[11px] font-bold uppercase text-muted hover:bg-brand hover:text-white"
            >
              Reset All
            </Link>
          )}
        </aside>

        {/* products */}
        <div className="min-w-0">
          <div className="mb-4 hidden flex-wrap items-center justify-between gap-3 border border-line bg-soft px-3 py-2 lg:flex">
            <div className="hidden items-center gap-3 sm:flex">
              <span className="text-xs font-bold uppercase text-faint">Grid View:</span>
              <div className="flex items-center gap-1">
                {[2, 3, 4, 5].map((c) => (
                  <Link
                    key={c}
                    href={colsHref(c)}
                    className={`grid h-6 w-6 place-items-center border text-xs ${
                      cols === c
                        ? "border-brand bg-brand text-white"
                        : "border-line text-muted hover:border-brand hover:text-brand"
                    }`}
                  >
                    {c}
                  </Link>
                ))}
              </div>
            </div>
            <SortSelect sort={sort} perPage={perPage} />
            <p className="text-xs text-faint">
              Showing {from} to {to} of {result.total} ({result.pages} Pages)
            </p>
          </div>

          {result.items.length === 0 ? (
            <p className="py-16 text-center text-sm text-faint">
              No products found in this category.
            </p>
          ) : (
            listView ? (
              <div className="border-t border-line">
                {result.items.map((p) => (
                  <ProductListRow key={p.id} p={p} />
                ))}
              </div>
            ) : (
              // phones: cards edge to edge with shared borders; computers: spaced cards
              <div className={`grid border-l border-t border-line lg:gap-3 lg:border-0 ${gridColsClass[cols]}`}>
                {result.items.map((p) => (
                  <ProductCard key={p.id} p={p} catalog />
                ))}
              </div>
            )
          )}

          <Pagination page={result.page} pages={result.pages} makeHref={makeHref} />
        </div>
      </div>
    </div>
  );
}
