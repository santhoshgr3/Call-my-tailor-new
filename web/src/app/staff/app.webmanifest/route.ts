/** Lets the staff app be installed on a phone's home screen. Contains nothing private, so no login is needed. */
export function GET() {
  return Response.json(
    {
      name: "Call My Tailor Staff",
      short_name: "CMT Staff",
      id: "/staff",
      start_url: "/staff",
      scope: "/",
      display: "standalone",
      background_color: "#f6f6f6",
      theme_color: "#ffffff",
      icons: [
        { src: "/staff-icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/staff-icon-512.png", sizes: "512x512", type: "image/png" },
        { src: "/staff-icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    },
    { headers: { "content-type": "application/manifest+json", "cache-control": "public, max-age=3600" } },
  );
}
