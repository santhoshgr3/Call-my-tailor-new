/**
 * Our own drawings for the measurement picker: grey figures on a 100x100 board, with the measuring line in black.
 * `measureArt(view, marks)` gives the inside of an <svg>. Everything here is fixed text, nothing comes from users.
 */
type P = [number, number];
const G = "#cbcbcb"; // figure
const D = "#a9a9a9"; // clothes
const n = (v: number) => +v.toFixed(1);

/** Smooth closed outline through the points. */
function blob(p: P[], fill = G) {
  const at = (i: number) => p[(i + p.length) % p.length];
  let d = `M${n(p[0][0])} ${n(p[0][1])}`;
  for (let i = 0; i < p.length; i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`;
  }
  return `<path d="${d}Z" fill="${fill}"/>`;
}
/** Right half given as distance from the middle; the left half is its mirror. */
const both = (p: P[], fill = G) => blob([...p.map(([x, y]) => [50 + x, y] as P), ...[...p].reverse().map(([x, y]) => [50 - x, y] as P)], fill);
const twin = (p: P[], fill = G) => blob(p.map(([x, y]) => [50 + x, y]), fill) + blob(p.map(([x, y]) => [50 - x, y]), fill);
const flip = (s: string) => `<g transform="matrix(-1 0 0 1 100 0)">${s}</g>`;
const fingers = (l: [number, number, number, number][], w: number) => l.map((f) => `<path d="M${f[0]} ${f[1]}L${f[2]} ${f[3]}" stroke="${G}" stroke-width="${w}" stroke-linecap="round"/>`).join("");
const white = (d: string, w = 0.7) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round"/>`;
/** An open hand hanging down, wrist at (x, y). */
const hand = (x: number, y: number) =>
  `<ellipse cx="${x + 1}" cy="${y + 3.5}" rx="3" ry="4.400" fill="${G}"/>` +
  fingers([[x - 1, y + 2, x - 3.6, y + 8], [x, y + 6, x - 0.4, y + 13], [x + 1.4, y + 6, x + 1.8, y + 13.4], [x + 2.6, y + 5.5, x + 3.8, y + 12.6], [x + 3.2, y + 4.5, x + 5.4, y + 10.6]], 1.5);

/* ---------- men ---------- */
const mBody = both([[4.6, -3], [5, 4], [8, 8.5], [17, 12], [21.5, 17], [21, 26], [18.6, 33], [17, 44], [16.6, 54], [17.8, 64], [19, 74], [19, 86], [18, 106], [2, 106], [0.8, 84]]);
const mArm: P[] = [[14, 11], [21.5, 14], [25, 22], [26.8, 36], [30, 47], [33, 59], [35.4, 70], [31.4, 71], [27.4, 60], [23.4, 49], [20.6, 38], [17, 26]];
const mArmR = blob(mArm.map(([x, y]) => [50 + x, y])) + hand(82.4, 69);
const mAkimbo = blob([[64, 11], [71.5, 14.5], [77, 25], [84.5, 38], [85, 43], [79, 50], [70, 57], [66, 60], [65, 56], [71, 49], [76.5, 42], [71, 34], [66, 25]]);
const mTorso = mBody + mArmR + flip(mArmR);
const mTorsoHip = mBody + flip(mArmR) + mAkimbo;

/* ---------- women ---------- */
const wBody = both([[3.6, -3], [3.8, 4], [6.6, 8], [14, 11], [17, 15.5], [16, 24], [14.6, 31], [11.6, 41], [12.6, 50], [17, 60], [19, 70], [18.6, 84], [17, 106], [1.6, 106], [0.6, 82]]);
const wArm: P[] = [[11.5, 10.4], [17.5, 13], [20.4, 20], [21.8, 33], [25.4, 45], [29.4, 57], [32.4, 68.5], [29, 69.5], [25, 58], [20.6, 46.5], [17.4, 35], [14, 24]];
const wArmR = blob(wArm.map(([x, y]) => [50 + x, y])) + hand(80, 67.5);
const wTorso = wBody + wArmR + flip(wArmR);
const head = `<path d="M37.500 -14C38 -1 43 5 50 5C57 5 62 -1 62.500 -14Z" fill="${G}"/>`;
const bust = white("M38 21.500C37.500 27.500 47 29.500 49.200 23.500M62 21.500C62.500 27.500 53 29.500 50.800 23.500") + `<circle cx="50" cy="46.500" r=".9" fill="#fff"/>`;
const wFront = wTorso + head + bust;
const back = (y: number, s = 6) => `<text x="50" y="${y}" text-anchor="middle" font-size="${s}" font-family="Arial,sans-serif" fill="#fff">BACK</text>`;
const seams = white("M36.500 10.500C39.500 17 39 25 37 32M63.500 10.500C60.500 17 61 25 63 32");
const scoop = white("M40 8.500C41 17.500 59 17.500 60 8.500M36.500 9.800C38 22.500 62 22.500 63.500 9.800");

/* ---------- legs ---------- */
const leg: P[] = [[0, -4], [17, -4], [18.6, 8], [18, 22], [15.6, 38], [14, 49], [14.6, 60], [12.6, 74], [10.6, 86], [12.6, 93], [13.6, 98], [9, 99], [6.8, 94], [7, 86], [5.6, 73], [3.8, 60], [4, 49], [2.6, 34], [1, 18], [-1, 12]];
const legs = twin(leg);
const legHand = blob([[13, -4], [19, -4], [20.500, 4], [16.500, 5]]) + hand(17, 4);
const legsHand = legs + legHand;
const full = (torso: string) => `<svg x="26" y="1" width="48" height="41.300" viewBox="0 -6 100 86">${torso}</svg><svg x="26" y="38" width="48" height="57.500" viewBox="0 13.600 100 87" preserveAspectRatio="none">${legs}</svg>`;

/* ---------- close-ups and clothes ---------- */
const armBent = blob([[-4, 106], [-4, 10], [12, 9], [25, 4], [32, 7], [46, 14], [58, 19], [70, 30], [81, 45], [91, 62], [92, 74], [87, 90], [83, 106], [73, 106], [77, 88], [77, 74], [70, 63], [62, 56], [58, 64], [57, 84], [57, 106]]);
const wrist = blob([[-2, 96], [18, 76], [38, 52], [46, 43], [58, 52], [50, 66], [36, 86], [24, 106], [4, 106]]) + `<ellipse cx="58" cy="40" rx="11" ry="13" transform="rotate(38 58 40)" fill="${G}"/>` +
  fingers([[54, 34, 58, 13], [60, 33, 70, 10], [64, 37, 81, 15], [67, 42, 88, 25], [58, 50, 80, 54]], 6);
const side = blob([[34, -4], [70, -4], [72, 8], [80, 22], [84, 36], [80, 50], [72, 62], [69, 80], [70, 106], [38, 106], [36, 82], [32, 62], [28, 46], [29, 28], [33, 12]]);
const kurta = wArmR + flip(wArmR) + both([[6, 6], [14, 10], [17.5, 15], [15.6, 26], [13.6, 40], [17, 56], [20, 74], [23, 108], [0, 108]], D) +
  twin([[12, 9.5], [18.5, 13], [21.5, 22], [23.5, 40], [17.5, 41], [15, 26]], D) + white("M42 7C43 15 57 15 58 7") + white("M65.500 26L67.400 41M34.500 26L32.600 41");
const kurtaLow = blob([[14, -4], [22, -4], [24, 20], [22, 34], [17, 36], [16, 18]]) + blob([[78, -4], [86, -4], [84, 18], [83, 36], [78, 34], [76, 20]]) + twin([[3, 80], [14, 80], [12, 106], [4, 106]]) +
  blob([[30, -4], [70, -4], [74, 14], [77, 40], [80, 88], [50, 90], [20, 88], [23, 40], [26, 14]], D) + white("M73.500 44L73.500 89", 1);
const skirt = blob([[8, 0], [17, 0], [18, 20], [16, 36], [11, 36], [10, 18]]) + blob([[92, 0], [83, 0], [82, 20], [84, 36], [89, 36], [90, 18]]) + twin([[5, 80], [14, 80], [12, 106], [6, 106]]) +
  `<path d="M37 -4L63 -4C67 22 82 58 94 78C70 90 30 90 6 78C18 58 33 22 37 -4Z" fill="${D}"/>` + white("M42 6C38 34 28 62 22 82M47 6C45 34 41 62 38 85M53 6C55 34 59 62 62 85M58 6C62 34 72 62 78 82", 1);
const gown = `<circle cx="38" cy="7" r="4" fill="${G}"/><path d="M36 10L40 10L45 17L43 27L46 34L31 34L34 27L32 17Z" fill="${G}"/><path d="M33 28L44 28C48 46 60 62 78 78C90 88 84 97 62 97C38 97 18 92 20 80C27 64 31 46 33 28Z" fill="${D}"/>`;

const VIEWS = {
  mBust: ["22 -5 56 56", mTorso], mBack: ["22 -5 56 56", mTorso + white("M36 12L36 46M64 12L64 46", 0.8)], mTorso: ["2 -5 96 96", mTorso], mHip: ["2 -5 96 96", mTorsoHip], mFull: ["0 -1 100 100", full(mTorsoHip)],
  wTorso: ["2 -5 96 96", wTorso], wFull: ["0 -1 100 100", full(wTorso)], wBust: ["23 -5 54 54", wFront], wNeck: ["23 -5 54 54", wTorso + head + scoop], wShoulder: ["23 -5 54 54", wTorso],
  wBack: ["23 -5 54 54", wTorso + head + seams + back(33)], wBackLow: ["23 -5 54 54", wTorso + head + back(43)], wBackNeck: ["23 -5 54 54", wTorso + head + scoop + back(30)],
  legs: ["0 0 100 100", legsHand], legsOnly: ["0 0 100 100", legs], arm: ["0 0 100 100", armBent], wrist: ["0 0 100 100", wrist], side: ["0 0 100 100", side],
  kurta: ["8 2 84 84", kurta], kurtaLow: ["0 0 100 100", kurtaLow], skirt: ["0 0 100 100", skirt], gown: ["0 0 100 100", gown],
} satisfies Record<string, [string, string]>;
export type ArtView = keyof typeof VIEWS;

/**
 * Marks, joined with ";":  "o x y rx ry [turn]" a tape around the body (front half black, far half grey),
 * "l x y x y ..." a smooth line through the points, "i x y y2" a line with end bars, "u" the crotch curve.
 */
export function measureArt(view: ArtView, marks: string): { box: string; html: string } {
  const [box, body] = VIEWS[view];
  const size = Number(box.split(" ")[2]);
  const w = n(size * 0.034);
  const html = marks.split(";").filter(Boolean).map((m) => {
    const [k, ...r] = m.trim().split(/\s+/);
    const v = r.map(Number);
    if (k === "o") {
      const [x, y, rx, ry, turn = 0] = v;
      const arc = (sweep: number, col: string) => `<path d="M${n(x - rx)} ${y}A${rx} ${ry} 0 0 ${sweep} ${n(x + rx)} ${y}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`;
      return `<g transform="rotate(${turn} ${x} ${y})">${arc(1, "#8b8b8b")}${arc(0, "#0b0b0b")}</g>`;
    }
    if (k === "i") return `<path d="M${v[0]} ${v[1]}V${v[2]}M${v[0] - 7} ${v[1]}h14M${v[0] - 7} ${v[2]}h14" stroke="#0b0b0b" stroke-width="${n(w * 0.6)}" stroke-linecap="round"/>`;
    if (k === "u") return `<path d="M23 38C26 92 82 96 87 34" fill="none" stroke="#0b0b0b" stroke-width="2.200"/><path d="M23 38L22 26M87 34L88 22" stroke="#0b0b0b" stroke-width="3" stroke-linecap="round" stroke-dasharray="0 5"/>`;
    const p: P[] = [];
    for (let i = 0; i < v.length; i += 2) p.push([v[i], v[i + 1]]);
    let d = `M${p[0][0]} ${p[0][1]}`;
    for (let i = 0; i < p.length - 1; i++) {
      const [a, b, c, e] = [p[i - 1] ?? p[i], p[i], p[i + 1], p[i + 2] ?? p[i + 1]];
      d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${c[0]} ${c[1]}`;
    }
    return `<path d="${d}" fill="none" stroke="#0b0b0b" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }).join("");
  return { box, html: body + html };
}
