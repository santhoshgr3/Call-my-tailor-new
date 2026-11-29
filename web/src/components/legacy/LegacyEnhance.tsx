"use client";

import { useEffect } from "react";

/** Move a Bootstrap carousel one slide forward (dir = 1) or back (dir = -1). */
function stepCarousel(carousel: Element, dir: number) {
  const items = Array.from(carousel.querySelectorAll<HTMLElement>(".carousel-inner > .item"));
  if (items.length < 2) return;
  const cur = Math.max(0, items.findIndex((i) => i.classList.contains("active")));
  items[cur].classList.remove("active");
  items[(cur + dir + items.length) % items.length].classList.add("active");
}

/** Collect the fields around a legacy submit button and post them to /api/contact. */
async function sendLegacyForm(btn: HTMLInputElement | HTMLButtonElement) {
  // the smallest ancestor that holds the form's fields
  let box: HTMLElement | null = btn.parentElement;
  while (box && !box.querySelector('input[type="email"], input[type="tel"]')) box = box.parentElement;
  if (!box) return;
  const fields = Array.from(
    box.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select"),
  ).filter((f) => !["hidden", "submit", "button", "file"].includes((f as HTMLInputElement).type));
  const label = (f: Element) =>
    (f as HTMLInputElement).placeholder ||
    f.closest("p, div, label")?.querySelector("label")?.textContent?.trim() ||
    ((f as HTMLInputElement).name || "Field").replace(/^your-/, "").replace(/^\w/, (c) => c.toUpperCase());
  const get = (sel: string) => (box!.querySelector<HTMLInputElement>(sel)?.value || "").trim();
  const name = get('input[name="your-name"]') || get('input[type="text"]');
  const email = get('input[type="email"]');
  const phone = get('input[type="tel"]');
  const status = (msg: string, ok: boolean) => {
    let el = box!.querySelector<HTMLElement>(".legacy-form-status");
    if (!el) {
      el = document.createElement("p");
      el.className = "legacy-form-status";
      btn.insertAdjacentElement("afterend", el);
    }
    el.textContent = msg;
    el.style.cssText = `margin-top:10px;font-weight:600;color:${ok ? "#15803d" : "#dc2626"}`;
  };
  if (!name || !phone || !email) {
    status("Please fill in your name, email and phone number.", false);
    return;
  }
  const lines = fields
    .filter((f) => f.value.trim())
    .map((f) => `${label(f)}: ${f.value.trim()}`);
  const title = document.querySelector("h1, .legacy-page h2")?.textContent?.trim() || document.title;
  const btnText = (btn as HTMLInputElement).value || btn.textContent || "Form";
  btn.setAttribute("disabled", "true");
  try {
    const r = await fetch("/api/contact", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: name.slice(0, 80),
        email,
        phone: phone.slice(0, 20),
        subject: `${btnText.trim()} — ${location.pathname}`.slice(0, 120),
        message: [`Page: ${title}`, ...lines].join("\n").slice(0, 2000),
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Could not send");
    fields.forEach((f) => (f.value = ""));
    status("Thank you! We have received your details and will contact you soon.", true);
  } catch (err) {
    status(err instanceof Error ? err.message : "Could not send. Please try again.", false);
  } finally {
    btn.removeAttribute("disabled");
  }
}

/**
 * Small behaviours the old theme provided with jQuery: FAQ accordions (one open at a time), tabs,
 * Bootstrap carousels (arrows + auto-advance) and the number counters (data-count).
 */
export function LegacyEnhance() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;

      // the old site's contact-form blocks (Join Us application, Price List booking) — send them to
      // Admin → Contact Messages instead of doing nothing
      const submit = target.closest<HTMLInputElement>('.legacy-page input[type="submit"], .legacy-page button[type="submit"]');
      if (submit && !submit.closest("form[action]")) {
        e.preventDefault();
        void sendLegacyForm(submit);
        return;
      }

      const slide = target.closest<HTMLElement>(".legacy-page [data-slide]");
      if (slide) {
        e.preventDefault();
        const carousel = slide.closest(".carousel");
        if (carousel) stepCarousel(carousel, slide.getAttribute("data-slide") === "prev" ? -1 : 1);
        return;
      }

      const tab = target.closest<HTMLAnchorElement>('.legacy-page a[data-toggle="tab"]');
      if (tab) {
        e.preventDefault();
        const nav = tab.closest(".nav");
        const root = nav?.parentElement;
        const pane = root?.querySelector<HTMLElement>(tab.getAttribute("href") || "#none");
        if (nav && root && pane) {
          nav.querySelectorAll("li").forEach((li) => li.classList.remove("active"));
          tab.closest("li")?.classList.add("active");
          root.querySelectorAll(".tab-content > .tab-pane").forEach((x) => x.classList.remove("active", "in"));
          pane.classList.add("active", "in");
        }
        return;
      }

      const head = target.closest<HTMLElement>(".legacy-page .accordion-heading");
      if (!head) return;
      const group = head.closest(".yt-accordion-group");
      const inner = group?.querySelector<HTMLElement>(".yt-accordion-inner");
      if (!group || !inner) return;
      const wasOpen = inner.classList.contains("open");
      document.querySelectorAll(".legacy-page .yt-accordion-inner.open").forEach((n) => n.classList.remove("open"));
      document.querySelectorAll(".legacy-page .accordion-heading.active").forEach((n) => n.classList.remove("active"));
      if (!wasOpen) {
        inner.classList.add("open");
        head.classList.add("active");
      }
    };
    document.addEventListener("click", onClick);

    // auto-advancing carousels
    const timers = Array.from(document.querySelectorAll('.legacy-page .carousel[data-ride="carousel"]')).map((c) =>
      window.setInterval(() => stepCarousel(c, 1), 5000),
    );

    // counters: show the real number, counting up once the box scrolls into view
    const counters = Array.from(document.querySelectorAll<HTMLElement>(".legacy-page .counter[data-count]"));
    const run = (el: HTMLElement) => {
      const to = Number(el.dataset.count) || 0;
      const start = performance.now();
      const tick = (t: number) => {
        const p = Math.min(1, (t - start) / 1500);
        el.textContent = String(Math.round(to * p));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    let io: IntersectionObserver | null = null;
    if ("IntersectionObserver" in window) {
      io = new IntersectionObserver((entries) => {
        for (const en of entries) {
          if (en.isIntersecting) {
            run(en.target as HTMLElement);
            io?.unobserve(en.target);
          }
        }
      });
      counters.forEach((c) => io!.observe(c));
    } else {
      counters.forEach((c) => (c.textContent = c.dataset.count || c.textContent));
    }

    return () => {
      document.removeEventListener("click", onClick);
      timers.forEach((t) => window.clearInterval(t));
      io?.disconnect();
    };
  }, []);
  return null;
}
