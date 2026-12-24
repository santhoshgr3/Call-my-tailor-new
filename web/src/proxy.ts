import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * The staff / management app lives ONLY on management.<domain>.
 *  - management host: serves just /staff (shown at the root), nothing else.
 *  - every other host (the public shop): /staff does not exist.
 */
export function proxy(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").toLowerCase();
  // Next re-fetches the page after a form submit (server action redirect) from its own address, so the
  // Host header can be lost; that internal request still carries the browser's Origin / Referer.
  let from = "";
  try {
    from = new URL(req.headers.get("origin") || req.headers.get("referer") || "").host.toLowerCase();
  } catch {}
  const internalStaff = req.headers.has("x-action-redirect") && from.startsWith("management.");
  const isMgmt = host.startsWith("management.") || internalStaff;
  const path = req.nextUrl.pathname;
  const onStaff = path === "/staff" || path.startsWith("/staff/");

  if (!isMgmt) {
    // Main site: pretend the staff app is not here.
    if (onStaff) return NextResponse.rewrite(new URL("/__not-found", req.url));
    return NextResponse.next();
  }

  if (path === "/robots.txt") {
    return new NextResponse("User-agent: *\nDisallow: /\n", { headers: { "content-type": "text/plain" } });
  }
  if (path === "/") return NextResponse.rewrite(new URL("/staff", req.url));
  if (onStaff) {
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }
  if (path === "/login") return NextResponse.rewrite(new URL("/staff/login", req.url));
  // Anything else (shop pages, admin, API ...) is not available here.
  return NextResponse.redirect(new URL("/", req.url));
}

export const config = {
  // Skip Next internals and static files.
  matcher: ["/((?!_next/|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|woff2?|css|js|map)$).*)"],
};
