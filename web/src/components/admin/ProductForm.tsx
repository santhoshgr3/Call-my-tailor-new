"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { inputCls, Field, SubmitButton } from "./ui";
import { uploadImage } from "./ImageField";
import { RichTextField } from "./RichTextField";
import { RelatedPicker } from "./RelatedPicker";
import {
  createProduct,
  updateProduct,
  type ProductFormState,
} from "@/app/admin/products/actions";

type Cat = { id: string; name: string; parentId: string | null };
type ImageRow = { url: string; alt: string };
type SpecRow = { key: string; value: string };
type OptRow = {
  label: string;
  type: string;
  required: boolean;
  values: { label: string; priceDelta: number }[];
};

export type ProductInitial = {
  id?: string;
  name: string;
  slug: string;
  sku: string;
  price: number;
  oldPrice: number | "";
  stockStatus: string;
  quantity: number;
  shortDescription: string;
  description: string;
  descriptionHtml: string;
  metaTitle: string;
  metaDescription: string;
  tags: string;
  customTabs: { title: string; html: string }[];
  relatedIds: string[];
  isActive: boolean;
  isFeatured: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  isTrending: boolean;
  rating: number;
  ratingCount: number;
  soldCount: number;
  images: ImageRow[];
  specs: SpecRow[];
  options: OptRow[];
  categoryIds: string[];
};

export function ProductForm({
  initial,
  categories,
  brandLogos = [],
  mode,
  justCreated,
}: {
  initial: ProductInitial;
  categories: Cat[];
  /** Fabric Brands with their logos (Admin → Homepage), used when the product has no logo of its own */
  brandLogos?: { name: string; logoUrl: string | null }[];
  mode: "create" | "edit";
  justCreated?: boolean;
}) {
  const action = mode === "create" ? createProduct : updateProduct;
  const [state, formAction] = useActionState<ProductFormState, FormData>(action, {});

  const [images, setImages] = useState<ImageRow[]>(initial.images);
  // the product's own brand logo is kept as a "Brand Logo" item-specific but edited in its own box
  const isLogoSpec = (s: SpecRow) => s.key.trim().toLowerCase() === "brand logo";
  // so is the line under the price
  const isCaptionSpec = (s: SpecRow) => s.key.trim().toLowerCase() === "price caption";
  const [priceCaption, setPriceCaption] = useState(initial.specs.find(isCaptionSpec)?.value ?? "");
  const [specs, setSpecs] = useState<SpecRow[]>(initial.specs.filter((s) => !isLogoSpec(s) && !isCaptionSpec(s)));
  const [brandLogo, setBrandLogo] = useState(initial.specs.find(isLogoSpec)?.value ?? "");
  const [logoBusy, setLogoBusy] = useState(false);
  // the logo the product page falls back to: the one for this product's Fabric Brand
  const brandName =
    specs.find((s) => ["fabric brand", "brand"].includes(s.key.trim().toLowerCase()))?.value.trim() ?? "";
  const inheritedLogo = brandName
    ? brandLogos.find((b) => b.name.trim().toLowerCase() === brandName.toLowerCase())?.logoUrl ?? ""
    : "";
  const shownLogo = brandLogo || inheritedLogo;
  // set / clear the "Fabric Brand" item specific from the Brand dropdown
  function setBrandSpec(name: string) {
    setSpecs((p) => {
      const isBrand = (x: SpecRow) => ["fabric brand", "brand"].includes(x.key.trim().toLowerCase());
      const at = p.findIndex(isBrand);
      const rest = p.filter((x, i) => !isBrand(x) || i === at); // keep only the first brand row
      if (!name) return rest.filter((x) => !isBrand(x));
      const row = { key: "Fabric Brand", value: name };
      return at < 0 ? [row, ...rest] : rest.map((x) => (isBrand(x) ? row : x));
    });
  }
  const [options, setOptions] = useState<OptRow[]>(initial.options);
  // "Brand" product option: the brands the customer can choose from on the product page
  const isBrandOpt = (o: OptRow) => /^(select\s+)?brands?$/i.test(o.label.trim());
  const brandOpt = options.find(isBrandOpt);
  const brandChoiceNames = [
    ...brandLogos.map((b) => b.name),
    ...(brandOpt?.values.map((v) => v.label) ?? []).filter(
      (l) => !brandLogos.some((b) => b.name.trim().toLowerCase() === l.trim().toLowerCase()),
    ),
  ];
  function updateBrandOpt(fn: (o: OptRow) => OptRow | null) {
    setOptions((p) => {
      const at = p.findIndex(isBrandOpt);
      const cur = at >= 0 ? p[at] : { label: "Brand", type: "radio", required: true, values: [] };
      const next = fn(cur);
      const keep = next && next.values.length ? next : null;
      if (at < 0) return keep ? [...p, keep] : p;
      return keep ? p.map((x, i) => (i === at ? keep : x)) : p.filter((_, i) => i !== at);
    });
  }
  function toggleBrandChoice(name: string, on: boolean) {
    updateBrandOpt((o) => ({
      ...o,
      values: on
        ? [...o.values, { label: name, priceDelta: 0 }].sort(
            (a, b) => brandChoiceNames.indexOf(a.label) - brandChoiceNames.indexOf(b.label),
          )
        : o.values.filter((v) => v.label !== name),
    }));
  }

  const [catIds, setCatIds] = useState<string[]>(initial.categoryIds);
  const [tabs, setTabs] = useState<{ title: string; html: string }[]>(initial.customTabs);
  const [related, setRelated] = useState<string[]>(initial.relatedIds);
  const [uploading, setUploading] = useState(false);

  const parents = categories.filter((c) => !c.parentId);

  async function upload(files: FileList | null) {
    if (!files || !files.length) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        try {
          const url = await uploadImage(file);
          setImages((prev) => [...prev, { url, alt: initial.name }]);
        } catch {
          /* skip files that fail to upload */
        }
      }
    } finally {
      setUploading(false);
    }
  }

  const move = (arr: ImageRow[], i: number, dir: -1 | 1): ImageRow[] => {
    const j = i + dir;
    if (j < 0 || j >= arr.length) return arr;
    const copy = [...arr];
    [copy[i], copy[j]] = [copy[j], copy[i]];
    return copy;
  };

  return (
    <form action={formAction} className="space-y-6 pb-16">
      {mode === "edit" && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="images" value={JSON.stringify(images)} />
      <input
        type="hidden"
        name="specs"
        value={JSON.stringify([
          ...specs,
          ...(brandLogo.trim() ? [{ key: "Brand Logo", value: brandLogo.trim() }] : []),
          ...(priceCaption.trim() ? [{ key: "Price Caption", value: priceCaption.trim() }] : []),
        ])}
      />
      <input type="hidden" name="options" value={JSON.stringify(options)} />
      <input type="hidden" name="categoryIds" value={JSON.stringify(catIds)} />
      <input type="hidden" name="customTabs" value={JSON.stringify(tabs)} />
      <input type="hidden" name="relatedIds" value={JSON.stringify(related)} />

      {justCreated && (
        <p className="rounded border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
          Product created.
        </p>
      )}
      {state.error && (
        <p className="rounded border border-brand/40 bg-brand/5 px-3 py-2 text-sm text-brand">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p className="rounded border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
          Saved.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          {/* Basic */}
          <div className="rounded-lg border border-line bg-white p-5">
            <h2 className="mb-4 font-bold">Basic information</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" className="sm:col-span-2">
                <input name="name" defaultValue={initial.name} required className={inputCls} />
              </Field>
              <Field label="Slug" hint="Leave blank to auto-generate from name">
                <input name="slug" defaultValue={initial.slug} className={inputCls} />
              </Field>
              <Field label="SKU / Product Code">
                <input name="sku" defaultValue={initial.sku} className={inputCls} />
              </Field>
              <Field label="Price (₹)">
                <input
                  name="price"
                  type="number"
                  min={0}
                  defaultValue={initial.price}
                  className={inputCls}
                />
              </Field>
              <Field label="Compare-at / old price (₹)">
                <input
                  name="oldPrice"
                  type="number"
                  min={0}
                  defaultValue={initial.oldPrice || ""}
                  className={inputCls}
                />
              </Field>
              <Field
                label="Caption under price"
                hint="Empty = women's products show the line from Site Settings. Type - to show nothing."
              >
                <input
                  value={priceCaption}
                  onChange={(e) => setPriceCaption(e.target.value)}
                  maxLength={120}
                  placeholder="e.g. Only Stitching Price"
                  className={inputCls}
                />
              </Field>
              <Field label="Stock status">
                <select name="stockStatus" defaultValue={initial.stockStatus} className={inputCls}>
                  <option>In Stock</option>
                  <option>Made to Order</option>
                  <option>Pre-Order</option>
                  <option>Out Of Stock</option>
                </select>
              </Field>
              <Field label="Quantity">
                <input
                  name="quantity"
                  type="number"
                  min={0}
                  defaultValue={initial.quantity}
                  className={inputCls}
                />
              </Field>
              <Field
                label="Tags"
                hint="Comma-separated, shown as chips under the product (e.g. cream trousers, casual pants fabric). Leave blank to show the categories."
                className="sm:col-span-2"
              >
                <input name="tags" defaultValue={initial.tags} className={inputCls} />
              </Field>
              <Field label="Short description" className="sm:col-span-2">
                <textarea
                  name="shortDescription"
                  defaultValue={initial.shortDescription}
                  rows={2}
                  className={inputCls}
                />
              </Field>
              <div className="sm:col-span-2">
                <span className="mb-1 block text-xs font-bold uppercase text-faint">
                  Full description
                </span>
                <RichTextField
                  name="descriptionHtml"
                  defaultValue={
                    initial.descriptionHtml ||
                    (initial.description ? `<p>${initial.description}</p>` : "")
                  }
                  minHeight={200}
                />
              </div>
            </div>
          </div>

          {/* Images */}
          <div className="rounded-lg border border-line bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold">Images</h2>
              <label className="btn-outline !py-1.5 !text-[11px]">
                {uploading ? "Uploading…" : "Upload"}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  hidden
                  onChange={(e) => upload(e.target.files)}
                />
              </label>
            </div>
            <div className="space-y-2">
              {images.map((im, i) => (
                <div key={i} className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={im.url}
                    alt=""
                    className="h-12 w-10 shrink-0 rounded border border-line object-cover"
                  />
                  <input
                    value={im.url}
                    onChange={(e) =>
                      setImages((p) => p.map((x, k) => (k === i ? { ...x, url: e.target.value } : x)))
                    }
                    className={inputCls}
                    placeholder="/img/… or https://…"
                  />
                  <button
                    type="button"
                    onClick={() => setImages((p) => move(p, i, -1))}
                    className="px-1 text-faint"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => setImages((p) => move(p, i, 1))}
                    className="px-1 text-faint"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => setImages((p) => p.filter((_, k) => k !== i))}
                    className="px-1 text-brand"
                  >
                    ✕
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setImages((p) => [...p, { url: "", alt: initial.name }])}
                className="text-xs font-semibold text-brand"
              >
                + Add image URL
              </button>
            </div>
          </div>

          {/* Specs */}
          <div className="rounded-lg border border-line bg-white p-5">
            <h2 className="mb-4 font-bold">Item specifics</h2>
            <div className="space-y-2">
              {specs.map((s, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    value={s.key}
                    onChange={(e) =>
                      setSpecs((p) => p.map((x, k) => (k === i ? { ...x, key: e.target.value } : x)))
                    }
                    placeholder="Attribute (e.g. Fabric Brand)"
                    className={inputCls}
                  />
                  <input
                    value={s.value}
                    onChange={(e) =>
                      setSpecs((p) =>
                        p.map((x, k) => (k === i ? { ...x, value: e.target.value } : x)),
                      )
                    }
                    placeholder="Value (e.g. Raymond)"
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={() => setSpecs((p) => p.filter((_, k) => k !== i))}
                    className="px-2 text-brand"
                  >
                    ✕
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setSpecs((p) => [...p, { key: "", value: "" }])}
                className="text-xs font-semibold text-brand"
              >
                + Add specific
              </button>
            </div>
          </div>

          {/* Brand (cloth brand) */}
          <div className="rounded-lg border border-line bg-white p-5">
            <h2 className="font-bold">Brand</h2>
            <p className="mb-3 mt-1 text-xs text-faint">
              The cloth brand of this product (shown next to the price). Add or edit brands in{" "}
              <a href="/admin/brands" target="_blank" className="font-semibold text-brand underline">
                Admin → Brands
              </a>
              .
            </p>
            <select
              value={brandName}
              onChange={(e) => setBrandSpec(e.target.value)}
              className={inputCls + " max-w-sm"}
            >
              <option value="">— No brand —</option>
              {brandName && !brandLogos.some((b) => b.name.trim().toLowerCase() === brandName.toLowerCase()) && (
                <option value={brandName}>{brandName} (not in brand list)</option>
              )}
              {brandLogos.map((b) => (
                <option key={b.name} value={b.name}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          {/* Brand logo */}
          <div className="rounded-lg border border-line bg-white p-5">
            <h2 className="font-bold">Brand logo</h2>
            <p className="mb-4 mt-1 text-xs text-faint">
              Shown in the box next to the price on this product&apos;s page. Leave empty to use the logo of the
              product&apos;s Fabric Brand from Admin → Homepage → Fabric Brands.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex flex-col items-center gap-1">
                <div className="flex h-[60px] w-[120px] items-center justify-center border border-line bg-white p-1">
                  {shownLogo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={shownLogo} alt="Brand logo" className="max-h-full max-w-full object-contain" />
                  ) : (
                    <span className="text-[11px] text-faint">No logo</span>
                  )}
                </div>
                <span className="max-w-[140px] text-center text-[10px] leading-tight text-faint">
                  {brandLogo
                    ? "This product's own logo"
                    : inheritedLogo
                      ? `From Fabric Brand “${brandName}”`
                      : brandName
                        ? `“${brandName}” has no logo in Fabric Brands`
                        : "No Fabric Brand set"}
                </span>
              </div>
              <div className="flex flex-col gap-2">
                <label className="btn-outline cursor-pointer !py-1.5 !text-[11px]">
                  {logoBusy ? "Uploading…" : brandLogo ? "Change logo" : "Upload logo"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={logoBusy}
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (!f) return;
                      setLogoBusy(true);
                      try {
                        setBrandLogo(await uploadImage(f, "Brand logos"));
                      } catch {
                        /* upload failed: keep the current logo */
                      } finally {
                        setLogoBusy(false);
                      }
                    }}
                  />
                </label>
                {brandLogo && (
                  <button type="button" onClick={() => setBrandLogo("")} className="text-left text-xs text-faint hover:text-brand">
                    Remove logo
                  </button>
                )}
              </div>
              <input
                value={brandLogo}
                onChange={(e) => setBrandLogo(e.target.value)}
                placeholder="…or paste an image address"
                className={`${inputCls} min-w-[220px] flex-1`}
              />
            </div>
          </div>

          {/* Related products */}
          <div className="rounded-lg border border-line bg-white p-5">
            <h2 className="font-bold">Related products</h2>
            <p className="mb-4 mt-1 text-xs text-faint">
              Products shown in the “Related Products” row on this product&apos;s page. Leave empty to show products
              from the same category automatically.
            </p>
            <RelatedPicker selectedIds={related} onChange={setRelated} excludeId={initial.id} />
          </div>

          {/* Custom tabs */}
          <div className="rounded-lg border border-line bg-white p-5">
            <h2 className="font-bold">Custom tabs</h2>
            <p className="mb-4 mt-1 text-xs text-faint">
              Extra tabs on the product page next to Description / Specifications / Reviews — for example “Shipping”,
              “Care instructions” or “Size guide”. HTML is allowed. Up to 6 tabs.
            </p>
            <div className="space-y-3">
              {tabs.map((t, i) => (
                <div key={i} className="rounded border border-line bg-soft p-3">
                  <input
                    value={t.title}
                    maxLength={40}
                    onChange={(e) => setTabs((p) => p.map((x, k) => (k === i ? { ...x, title: e.target.value } : x)))}
                    placeholder="Tab title"
                    className={inputCls + " mb-2 bg-white"}
                  />
                  <textarea
                    value={t.html}
                    rows={4}
                    onChange={(e) => setTabs((p) => p.map((x, k) => (k === i ? { ...x, html: e.target.value } : x)))}
                    placeholder="Tab content (text or HTML)"
                    className={inputCls + " bg-white"}
                  />
                  <button
                    type="button"
                    onClick={() => setTabs((p) => p.filter((_, k) => k !== i))}
                    className="mt-2 text-xs text-brand"
                  >
                    Remove tab
                  </button>
                </div>
              ))}
              {tabs.length < 6 && (
                <button
                  type="button"
                  onClick={() => setTabs((p) => [...p, { title: "", html: "" }])}
                  className="text-xs font-semibold text-brand"
                >
                  + Add tab
                </button>
              )}
            </div>
          </div>

          {/* Brands the customer can choose */}
          <div className="rounded-lg border border-line bg-white p-5">
            <h2 className="font-bold">Brands customer can choose</h2>
            <p className="mb-3 mt-1 text-xs text-faint">
              Tick the cloth brands offered for this product — the customer picks one on the product page. Add an
              extra price for costlier brands if needed. Manage the brand list in{" "}
              <a href="/admin/brands" target="_blank" className="font-semibold text-brand underline">
                Admin → Brands
              </a>
              .
            </p>
            {brandChoiceNames.length === 0 ? (
              <p className="text-sm text-muted">No brands yet — add them in Admin → Brands.</p>
            ) : (
              <>
                <div className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
                  {brandChoiceNames.map((name) => {
                    const v = brandOpt?.values.find((x) => x.label === name);
                    return (
                      <div key={name} className="flex items-center gap-2">
                        <label className="flex flex-1 items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={!!v}
                            onChange={(e) => toggleBrandChoice(name, e.target.checked)}
                            className="h-4 w-4"
                          />
                          {name}
                        </label>
                        {v && (
                          <input
                            type="number"
                            value={v.priceDelta}
                            onChange={(e) =>
                              updateBrandOpt((o) => ({
                                ...o,
                                values: o.values.map((x) =>
                                  x.label === name ? { ...x, priceDelta: Number(e.target.value) || 0 } : x,
                                ),
                              }))
                            }
                            title="Extra price for this brand (₹)"
                            placeholder="+₹"
                            className={inputCls + " !w-24 !py-1"}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      updateBrandOpt((o) => ({
                        ...o,
                        values: brandChoiceNames.map(
                          (n) => o.values.find((x) => x.label === n) ?? { label: n, priceDelta: 0 },
                        ),
                      }))
                    }
                    className="font-semibold text-brand"
                  >
                    Select all
                  </button>
                  <button type="button" onClick={() => updateBrandOpt(() => null)} className="font-semibold text-brand">
                    Clear
                  </button>
                  {brandOpt && (
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={brandOpt.required}
                        onChange={(e) => updateBrandOpt((o) => ({ ...o, required: e.target.checked }))}
                      />
                      Customer must choose a brand
                    </label>
                  )}
                  <span className="text-faint">{brandOpt?.values.length ?? 0} selected</span>
                </div>
              </>
            )}
          </div>

          {/* Options */}
          <div className="rounded-lg border border-line bg-white p-5">
            <h2 className="mb-4 font-bold">Options</h2>
            <div className="space-y-4">
              {options.map((o, i) => isBrandOpt(o) ? null : (
                <div key={i} className="rounded border border-line p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={o.label}
                      onChange={(e) =>
                        setOptions((p) =>
                          p.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)),
                        )
                      }
                      placeholder="Option label"
                      className={`${inputCls} flex-1`}
                    />
                    <select
                      value={o.type}
                      onChange={(e) =>
                        setOptions((p) =>
                          p.map((x, k) => (k === i ? { ...x, type: e.target.value } : x)),
                        )
                      }
                      className={inputCls + " w-auto"}
                    >
                      <option value="select">select</option>
                      <option value="radio">radio</option>
                    </select>
                    <label className="flex items-center gap-1 text-xs">
                      <input
                        type="checkbox"
                        checked={o.required}
                        onChange={(e) =>
                          setOptions((p) =>
                            p.map((x, k) => (k === i ? { ...x, required: e.target.checked } : x)),
                          )
                        }
                      />
                      required
                    </label>
                    <button
                      type="button"
                      onClick={() => setOptions((p) => p.filter((_, k) => k !== i))}
                      className="px-2 text-brand"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="mt-2 space-y-1 pl-3">
                    {o.values.map((v, vi) => (
                      <div key={vi} className="flex gap-2">
                        <input
                          value={v.label}
                          onChange={(e) =>
                            setOptions((p) =>
                              p.map((x, k) =>
                                k === i
                                  ? {
                                      ...x,
                                      values: x.values.map((vv, kk) =>
                                        kk === vi ? { ...vv, label: e.target.value } : vv,
                                      ),
                                    }
                                  : x,
                              ),
                            )
                          }
                          placeholder="Value"
                          className={inputCls}
                        />
                        <input
                          type="number"
                          value={v.priceDelta}
                          onChange={(e) =>
                            setOptions((p) =>
                              p.map((x, k) =>
                                k === i
                                  ? {
                                      ...x,
                                      values: x.values.map((vv, kk) =>
                                        kk === vi
                                          ? { ...vv, priceDelta: Number(e.target.value) }
                                          : vv,
                                      ),
                                    }
                                  : x,
                              ),
                            )
                          }
                          placeholder="+₹"
                          className={inputCls + " w-24"}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setOptions((p) =>
                              p.map((x, k) =>
                                k === i
                                  ? { ...x, values: x.values.filter((_, kk) => kk !== vi) }
                                  : x,
                              ),
                            )
                          }
                          className="px-2 text-brand"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setOptions((p) =>
                          p.map((x, k) =>
                            k === i
                              ? { ...x, values: [...x.values, { label: "", priceDelta: 0 }] }
                              : x,
                          ),
                        )
                      }
                      className="text-xs font-semibold text-brand"
                    >
                      + Add value
                    </button>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setOptions((p) => [
                    ...p,
                    { label: "", type: "select", required: false, values: [] },
                  ])
                }
                className="text-xs font-semibold text-brand"
              >
                + Add option
              </button>
            </div>
          </div>

          {/* SEO */}
          <div className="rounded-lg border border-line bg-white p-5">
            <h2 className="mb-4 font-bold">SEO</h2>
            <div className="space-y-4">
              <Field label="Meta title">
                <input name="metaTitle" defaultValue={initial.metaTitle} className={inputCls} />
              </Field>
              <Field label="Meta description">
                <textarea
                  name="metaDescription"
                  defaultValue={initial.metaDescription}
                  rows={2}
                  className={inputCls}
                />
              </Field>
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <div className="rounded-lg border border-line bg-white p-5">
            <h2 className="mb-3 font-bold">Visibility</h2>
            <div className="space-y-2 text-sm">
              {(
                [
                  ["isActive", "Active (visible on site)"],
                  ["isFeatured", "Featured"],
                  ["isBestSeller", "Best Seller"],
                  ["isNewArrival", "New Arrival"],
                  ["isTrending", "Trending"],
                ] as const
              ).map(([name, label]) => (
                <label key={name} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    name={name}
                    defaultChecked={initial[name]}
                    className="h-4 w-4"
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-line bg-white p-5">
            <h2 className="mb-3 font-bold">Ratings</h2>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Rating">
                <input
                  name="rating"
                  type="number"
                  step="0.1"
                  min={0}
                  max={5}
                  defaultValue={initial.rating}
                  className={inputCls}
                />
              </Field>
              <Field label="# reviews">
                <input
                  name="ratingCount"
                  type="number"
                  min={0}
                  defaultValue={initial.ratingCount}
                  className={inputCls}
                />
              </Field>
              <Field label="Sold">
                <input
                  name="soldCount"
                  type="number"
                  min={0}
                  defaultValue={initial.soldCount}
                  className={inputCls}
                />
              </Field>
            </div>
          </div>

          <div className="rounded-lg border border-line bg-white p-5">
            <h2 className="mb-3 font-bold">Categories</h2>
            <div className="max-h-72 space-y-1 overflow-y-auto text-sm">
              {parents.map((parent) => (
                <div key={parent.id}>
                  <label className="flex items-center gap-2 font-semibold">
                    <input
                      type="checkbox"
                      checked={catIds.includes(parent.id)}
                      onChange={(e) =>
                        setCatIds((p) =>
                          e.target.checked ? [...p, parent.id] : p.filter((x) => x !== parent.id),
                        )
                      }
                    />
                    {parent.name}
                  </label>
                  {categories
                    .filter((c) => c.parentId === parent.id)
                    .map((child) => (
                      <label key={child.id} className="ml-5 flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={catIds.includes(child.id)}
                          onChange={(e) =>
                            setCatIds((p) =>
                              e.target.checked
                                ? [...p, child.id]
                                : p.filter((x) => x !== child.id),
                            )
                          }
                        />
                        {child.name}
                      </label>
                    ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 flex items-center gap-3 border-t border-line bg-white/95 px-5 py-3 backdrop-blur md:pl-64">
        <SubmitButton>{mode === "create" ? "Create product" : "Save changes"}</SubmitButton>
        <Link href="/admin/products" className="btn-outline !py-2 !text-[11px]">
          Cancel
        </Link>
        {mode === "edit" && initial.id && (
          <Link
            href={`/product/${initial.slug}`}
            target="_blank"
            className="ml-auto text-xs text-brand hover:underline"
          >
            View on site ↗
          </Link>
        )}
      </div>
    </form>
  );
}
