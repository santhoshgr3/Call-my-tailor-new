import Link from "next/link";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { setSetting } from "@/lib/settings";
import { PageHeader, Card, Field, inputCls, SubmitButton } from "@/components/admin/ui";
import { ImageField } from "@/components/admin/ImageField";
import {
  ALL_LINKS_DEFAULT_BG,
  ALL_LINKS_DEFAULT_LOGO,
  ALL_LINKS_ICONS,
  ALL_LINKS_KEY,
  getAllLinks,
  type AllLink,
  type AllLinksIcon,
} from "@/lib/all-links";

export const dynamic = "force-dynamic";

const MAX_ROWS = 12;

async function saveAllLinks(fd: FormData) {
  "use server";
  await requireAdmin();
  const rows: { link: AllLink; order: number }[] = [];
  for (let i = 0; i < MAX_ROWS; i++) {
    const title = String(fd.get(`title_${i}`) || "").trim();
    const url = String(fd.get(`url_${i}`) || "").trim();
    if (!title || !url) continue;
    const icon = String(fd.get(`icon_${i}`) || "website") as AllLinksIcon;
    rows.push({
      link: {
        title,
        subtitle: String(fd.get(`subtitle_${i}`) || "").trim(),
        url,
        icon: (ALL_LINKS_ICONS as readonly string[]).includes(icon) ? icon : "website",
        image: String(fd.get(`image_${i}`) || "").trim() || undefined,
      },
      order: Number(fd.get(`order_${i}`) ?? i) || 0,
    });
  }
  const order = rows.sort((a, b) => a.order - b.order).map((r) => r.link);
  await setSetting(ALL_LINKS_KEY, {
    bg: String(fd.get("bg") || "").trim() || ALL_LINKS_DEFAULT_BG,
    logo: String(fd.get("logo") || "").trim() || ALL_LINKS_DEFAULT_LOGO,
    links: order,
  });
  revalidatePath("/admin/all-links");
  revalidatePath("/all-links");
}

export default async function AdminAllLinks() {
  const cfg = await getAllLinks();
  // existing buttons plus two empty rows for adding more
  const blanks = Math.max(0, Math.min(2, MAX_ROWS - cfg.links.length));
  const rows: (AllLink | null)[] = [...cfg.links, ...Array.from({ length: blanks }, () => null)];

  return (
    <div className="max-w-4xl">
      <PageHeader
        title="All Links page"
        subtitle="The link-in-bio page for Instagram and WhatsApp: /all-links"
        action={
          <Link href="/all-links" target="_blank" className="btn-outline !py-2 !text-[11px]">
            Open page ↗
          </Link>
        }
      />
      <form action={saveAllLinks} className="space-y-6">
        <Card>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Background photo" hint="A tall photo works best (shown full-screen behind the buttons).">
              <ImageField name="bg" defaultValue={cfg.bg} />
            </Field>
            <Field label="Logo" hint="Shown in the white arch above the buttons.">
              <ImageField name="logo" defaultValue={cfg.logo} />
            </Field>
          </div>
        </Card>

        <Card>
          <h2 className="mb-1 font-bold">Buttons</h2>
          <p className="mb-4 text-xs text-faint">
            Leave a row&apos;s title or link empty to remove it. Links can be a page on this site (e.g. /book-visit)
            or a full web address.
          </p>
          <div className="space-y-3">
            {rows.map((l, i) => (
              <div key={i} className="grid gap-2 rounded border border-line p-3 sm:grid-cols-[60px_1fr_1fr]">
                <input
                  name={`order_${i}`}
                  type="number"
                  defaultValue={i}
                  title="Order"
                  className={inputCls}
                />
                <input name={`title_${i}`} defaultValue={l?.title ?? ""} placeholder="Title (e.g. Instagram)" className={inputCls} />
                <input name={`subtitle_${i}`} defaultValue={l?.subtitle ?? ""} placeholder="Subtitle" className={inputCls} />
                <select name={`icon_${i}`} defaultValue={l?.icon ?? "website"} className={inputCls}>
                  {ALL_LINKS_ICONS.map((ic) => (
                    <option key={ic} value={ic}>
                      {ic}
                    </option>
                  ))}
                </select>
                <input
                  name={`url_${i}`}
                  defaultValue={l?.url ?? ""}
                  placeholder="Link (https://… or /page)"
                  className={`${inputCls} sm:col-span-2`}
                />
                <div className="sm:col-span-3">
                  <ImageField
                    name={`image_${i}`}
                    defaultValue={l?.image ?? ""}
                    placeholder="Button image (optional — used instead of the drawn button)"
                    compact
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <SubmitButton>Save All Links page</SubmitButton>
      </form>
    </div>
  );
}
