/**
 * Every measuring point offered in the order form's picker, with a small diagram spec.
 * Shapes are drawn on a 100x100 body outline: "r:y:rx" = ring around the body at height y,
 * "e:cx:cy:rx:ry" = ring around a limb, "l:x1:y1:x2:y2" = a measuring line. Join several with ";".
 */
export type CatalogItem = { name: string; group: string; view: "front" | "back"; zoom: "F" | "U" | "L"; shapes: string; hint?: string };

export const MEASURE_GROUPS = ["Upper body", "Neck & shoulder", "Sleeve & arm", "Lengths", "Lower body", "Other"] as const;

const rows: [string, string, "front" | "back", "F" | "U" | "L", string, string?][] = [
  // upper body
  ["Neck", "Upper body", "front", "U", "r:17:5"],
  ["Upper chest", "Upper body", "front", "U", "r:27:15"],
  ["Chest", "Upper body", "front", "U", "r:32:15"],
  ["Bust", "Upper body", "front", "U", "r:33:15"],
  ["Under bust", "Upper body", "front", "U", "r:38:13"],
  ["Blouse chest", "Upper body", "front", "U", "r:35:14", "Chest measured for a blouse, over the bust, snug"],
  ["Stomach", "Upper body", "front", "U", "r:49:13"],
  ["Waist", "Upper body", "front", "U", "r:44:12"],
  ["Hip", "Upper body", "front", "L", "r:56:15"],
  ["Apex to apex", "Upper body", "front", "U", "l:42:33:58:33", "Between the two bust points"],
  ["Back width", "Upper body", "back", "U", "l:36:28:64:28"],
  ["Cross back", "Upper body", "back", "U", "l:36:27:64:27", "Across the back between the two armholes"],
  ["Coat waist", "Upper body", "front", "U", "r:45:12", "Waist measured over the coat / jacket"],
  // neck & shoulder
  ["Shoulder", "Neck & shoulder", "front", "U", "l:33:21:67:21"],
  ["Half shoulder", "Neck & shoulder", "front", "U", "l:57:19:68:22", "Neck base to shoulder tip"],
  ["Front shoulder", "Neck & shoulder", "front", "U", "l:36:26:64:26", "Across the front, shoulder seam to shoulder seam"],
  ["Back shoulder", "Neck & shoulder", "back", "U", "l:36:26:64:26", "Across the back, shoulder seam to shoulder seam"],
  ["Shoulder round", "Neck & shoulder", "front", "U", "r:22:18", "Around both shoulders"],
  ["Halter round", "Neck & shoulder", "front", "U", "l:50:17:40:32;l:50:17:60:32", "Halter strap around the neck, down to the bust"],
  ["Front neck depth", "Neck & shoulder", "front", "U", "l:50:18:50:27"],
  ["Back neck depth", "Neck & shoulder", "back", "U", "l:50:18:50:24"],
  ["Front neck width", "Neck & shoulder", "front", "U", "l:42:18:58:18", "Across the front neckline"],
  ["Back neck width", "Neck & shoulder", "back", "U", "l:42:18:58:18", "Across the back neckline"],
  ["Armhole", "Neck & shoulder", "front", "U", "e:68:28:2.2:6"],
  ["Strap length", "Neck & shoulder", "front", "U", "l:40:21:44:31", "Strap from the shoulder to the top of the bust"],
  // sleeve & arm
  ["Sleeve length", "Sleeve & arm", "front", "U", "l:68:22:73:56"],
  ["Three fourth sleeve length", "Sleeve & arm", "front", "U", "l:68:22:72:46"],
  ["Half sleeve length", "Sleeve & arm", "front", "U", "l:68:22:70:36"],
  ["Sleeve length for suit", "Sleeve & arm", "front", "U", "l:68:22:72:48;l:72:48:73:56", "Shoulder tip to wrist bone, arm slightly bent, for a suit"],
  ["Coat sleeve length", "Sleeve & arm", "front", "U", "l:68:22:72:48;l:72:48:73:56", "Shoulder tip to where the coat sleeve should end"],
  ["Arm length", "Sleeve & arm", "front", "U", "l:68:22:76:40;l:76:40:73:56", "Shoulder tip over the bent elbow to the wrist"],
  ["Elbow length", "Sleeve & arm", "front", "U", "l:68:22:71:42"],
  ["Cap sleeve length", "Sleeve & arm", "front", "U", "l:68:22:69:28"],
  ["Bicep", "Sleeve & arm", "front", "U", "e:70:34:3.2:1.3"],
  ["Sleeve round", "Sleeve & arm", "front", "U", "e:70:33:3.2:1.3", "Around the upper arm / bicep"],
  ["Elbow round", "Sleeve & arm", "front", "U", "e:71:42:3:1.3"],
  ["Cap sleeve round", "Sleeve & arm", "front", "U", "e:69:27:3:1.3"],
  ["Wrist", "Sleeve & arm", "front", "U", "e:73:55:2.6:1.2"],
  ["Three fourth sleeve round", "Sleeve & arm", "front", "U", "e:72:46:2.8:1.2", "Opening at the end of a three-fourth sleeve"],
  // lengths
  ["Full height", "Lengths", "front", "F", "l:50:3:50:96", "Head to floor, standing straight"],
  ["Shoulder to apex", "Lengths", "front", "U", "l:40:21:45:33"],
  ["Nape to apex", "Lengths", "front", "U", "l:50:17:45:33", "Base of the neck to the bust point"],
  ["Nape to waist front", "Lengths", "front", "U", "l:50:17:50:44"],
  ["Nape to waist back", "Lengths", "back", "U", "l:50:17:50:44"],
  ["Shoulder to waist back", "Lengths", "back", "U", "l:40:21:44:44"],
  ["Waist length", "Lengths", "front", "U", "l:38:21:42:44", "Shoulder to the natural waist"],
  ["Stomach length", "Lengths", "front", "U", "l:38:21:42:50", "Shoulder to the fullest part of the stomach"],
  ["Hip length", "Lengths", "front", "L", "l:38:21:40:56", "Shoulder to the hip line"],
  ["Waist to hip", "Lengths", "front", "L", "l:50:44:50:56"],
  ["Blouse length", "Lengths", "front", "U", "l:38:21:38:40"],
  ["Kurti length", "Lengths", "front", "F", "l:38:21:37:76", "Shoulder to the hem of the kurti"],
  ["Kurta length", "Lengths", "front", "F", "l:38:21:37:78"],
  ["Shirt length", "Lengths", "front", "F", "l:38:21:38:62"],
  ["Jacket length", "Lengths", "front", "F", "l:38:21:37:62"],
  ["Sherwani length", "Lengths", "front", "F", "l:38:21:37:80"],
  ["Front length", "Lengths", "front", "F", "l:38:21:38:70"],
  ["Dress length", "Lengths", "front", "F", "l:38:21:36:84"],
  ["Lehenga length", "Lengths", "front", "F", "l:40:44:38:92"],
  ["Salwar length", "Lengths", "front", "F", "l:40:44:40:90"],
  ["Slit length", "Lengths", "front", "F", "l:46:66:46:92", "Length of the side slit"],
  ["Flare", "Lengths", "front", "F", "r:90:19", "Round the bottom hem"],
  // lower body
  ["Trouser waist", "Lower body", "front", "L", "r:46:12"],
  ["Seat", "Lower body", "front", "L", "r:58:15"],
  ["Thigh", "Lower body", "front", "L", "e:42:66:6.5:1.6"],
  ["Thigh length", "Lower body", "front", "L", "l:42:58:42:76", "Crotch to the top of the knee"],
  ["Above knee", "Lower body", "front", "L", "e:42:72:5.5:1.4"],
  ["Knee", "Lower body", "front", "L", "e:42:76:5:1.4"],
  ["Below knee", "Lower body", "front", "L", "e:42:80:4.6:1.3"],
  ["Calf", "Lower body", "front", "L", "e:42:84:4.4:1.3"],
  ["Ankle", "Lower body", "front", "L", "e:41:92:3.4:1.1"],
  ["Bottom / cuff", "Lower body", "front", "L", "e:41:92:3.4:1.1", "Opening at the ankle"],
  ["Shorts length", "Lower body", "front", "L", "l:38:46:40:66"],
  ["Knee length", "Lower body", "front", "L", "l:38:46:41:76", "Waist to the knee"],
  ["Knee to calf", "Lower body", "front", "L", "l:42:76:42:84"],
  ["Calf to ankle", "Lower body", "front", "L", "l:42:84:41:92"],
  ["Inseam", "Lower body", "front", "L", "l:50:60:45:92"],
  ["Outseam", "Lower body", "front", "L", "l:38:46:41:92"],
  ["Trouser length", "Lower body", "front", "L", "l:38:46:41:92"],
  ["Waist to ankle", "Lower body", "front", "L", "l:38:46:41:92"],
  ["Crotch to knee", "Lower body", "front", "L", "l:45:60:44:76"],
  ["Fly", "Lower body", "front", "L", "l:50:46:50:56", "Length of the front opening (fly)"],
  ["Crotch rise", "Lower body", "front", "L", "l:50:46:50:60"],
];

export const CATALOG: CatalogItem[] = rows.map(([name, group, view, zoom, shapes, hint]) => ({ name, group, view, zoom, shapes, hint }));
export const CATALOG_BY_NAME = new Map(CATALOG.map((c) => [c.name.toLowerCase(), c]));
export const catalogGroup = (name: string) => CATALOG_BY_NAME.get(name.toLowerCase())?.group ?? "Other";
export const CATALOG_HINTS: Record<string, string> = Object.fromEntries(CATALOG.filter((c) => c.hint).map((c) => [c.name, c.hint as string]));
