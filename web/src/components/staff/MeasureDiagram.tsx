import type { CatalogItem } from "@/lib/staff/measure-catalog";

const ZOOM = { F: "0 0 100 100", U: "22 6 56 54", L: "20 40 60 58" } as const;
const BODY =
  "M42 16 L42 20 C36 21 31 22 30 26 L27 48 L25 58 L29 58 L33 40 L34 36 C35 42 36 46 37 50 C34 54 34 58 36 62 L38 92 L44 92 L47 64 L50 62 L53 64 L56 92 L62 92 L64 62 C66 58 66 54 63 50 C64 46 65 42 66 36 L67 40 L71 58 L75 58 L73 48 L70 26 C69 22 64 21 58 20 L58 16 Z";

/** A small grey body outline with the measuring line or ring drawn in black. */
export function MeasureDiagram({ item, className = "" }: { item: Pick<CatalogItem, "view" | "zoom" | "shapes">; className?: string }) {
  return (
    <svg viewBox={ZOOM[item.zoom]} className={className} role="img" aria-hidden="true">
      <rect x="0" y="0" width="100" height="100" fill="#fff" />
      <circle cx="50" cy="9" r="6.5" fill="#d4d4d8" />
      <path d={BODY} fill="#d4d4d8" />
      {item.view === "back" && <text x="50" y="40" textAnchor="middle" fontSize="5" fill="#fff" fontWeight="700">BACK</text>}
      {item.shapes.split(";").map((s, i) => {
        const [k, ...n] = s.split(":");
        const v = n.map(Number);
        if (k === "r") return <ellipse key={i} cx="50" cy={v[0]} rx={v[1]} ry="2.2" fill="none" stroke="#111" strokeWidth="1.6" />;
        if (k === "e") return <ellipse key={i} cx={v[0]} cy={v[1]} rx={v[2]} ry={v[3]} fill="none" stroke="#111" strokeWidth="1.5" />;
        if (k === "l") return <line key={i} x1={v[0]} y1={v[1]} x2={v[2]} y2={v[3]} stroke="#111" strokeWidth="1.8" strokeLinecap="round" />;
        return null;
      })}
    </svg>
  );
}
