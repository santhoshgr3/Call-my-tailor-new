import type { ArtView } from "./measure-art";

/**
 * Every measuring point in the picker. `name` is what is saved on orders and customers, so never change one;
 * `label` is what staff read. Pictures are "view|marks" (see measure-art.ts), with a second one for men where it differs.
 */
export type CatalogItem = { name: string; label: string; group: string; art: string; menArt: string; hint?: string };
export type PickerSet = "male" | "female";

export const MEASURE_GROUPS = ["Upper body", "Neck & shoulder", "Sleeve & arm", "Lengths", "Lower body", "Other"] as const;

const rows: [name: string, label: string, group: string, art: `${ArtView}|${string}`, menArt?: `${ArtView}|${string}` | "", hint?: string][] = [
  ["Neck", "Neck", "Upper body", "wShoulder|o 50 3 4.6 1.8", "mBust|o 50 3.5 6 2.2"],
  ["Upper chest", "Upper Chest", "Upper body", "wBust|o 50 17.5 14.5 3.6", "mTorso|o 50 21 20 3.6"],
  ["Chest", "Chest", "Upper body", "wTorso|o 50 23 15.5 3.6", "mTorso|o 50 27 19 3.8"],
  ["Bust", "Bust", "Upper body", "wBust|o 50 25 14.5 3.2"],
  ["Under bust", "Blouse Below Bust", "Upper body", "wBust|o 50 31 14.5 2.6"],
  ["Blouse chest", "Blouse Chest", "Upper body", "wBust|o 50 24.5 14.8 3", "", "Chest measured for a blouse, over the bust, snug"],
  ["Stomach", "Stomach", "Upper body", "wBust|o 50 45.5 12.5 1.9", "mTorso|o 50 54 17 3.6"],
  ["Waist", "Waist", "Upper body", "wTorso|o 50 42 12 3", "mTorso|o 50 47 17 3.6"],
  ["Hip", "Hip", "Upper body", "wTorso|o 50 63 18 3.8", "mTorso|o 50 66 18.5 3.8"],
  ["Apex to apex", "Apex to Apex", "Upper body", "wBust|l 43.5 26.5 56.5 26.5", "", "Between the two bust points"],
  ["Back width", "Back Width", "Upper body", "wBack|l 38.5 24 61.5 24", "mBack|l 36 26 64 26"],
  ["Cross back", "Cross Back", "Upper body", "wBack|l 38.5 20 61.5 20", "mBack|l 36 22 64 22", "Across the back between the two armholes"],
  ["Coat waist", "Coat Waist", "Upper body", "wTorso|o 50 42 12.5 3", "mTorso|o 50 47 18 3.8", "Waist measured over the coat / jacket"],
  ["Shoulder", "Shoulder", "Neck & shoulder", "wShoulder|l 35 12.5 42 9 50 8.4 58 9 65 12.5", "mBust|l 31.5 14 41 9.3 50 8.4 59 9.3 68.5 14"],
  ["Half shoulder", "Half Shoulder", "Neck & shoulder", "wShoulder|l 56 8.6 61 9.8 66 12.8", "mBust|l 57 8.8 64 10.6 69.5 14.5", "Neck base to shoulder tip"],
  ["Front shoulder", "Front Shoulder", "Neck & shoulder", "wBust|l 38 16.5 62 16.5", "mBust|l 34 21 66 21", "Across the front, shoulder seam to shoulder seam"],
  ["Back shoulder", "Back Shoulder", "Neck & shoulder", "wBack|l 38 16 62 16", "mBack|l 36 17 64 17", "Across the back, shoulder seam to shoulder seam"],
  ["Shoulder round", "Shoulder Round", "Neck & shoulder", "wBust|o 50 13 18.5 1.7", "mBust|o 50 15 22 2.2", "Around both shoulders"],
  ["Halter round", "Halter Round", "Neck & shoulder", "wBust|l 43.5 7.5 40 14 36.5 22.5;l 56.5 7.5 60 14 63.5 22.5", "", "Halter strap around the neck, down to the bust"],
  ["Front neck depth", "Front Neck Depth", "Neck & shoulder", "wNeck|l 57.5 8 54 11.3 50.5 14.5", "mBust|l 50 6 50 17"],
  ["Front neck depth 2", "Front Neck Depth 2", "Neck & shoulder", "wNeck|l 57.5 8 53 13.5 49.5 19", "", "Slanting, from the neck side down to the front neckline"],
  ["Back neck depth", "Back Neck Depth", "Neck & shoulder", "wBackNeck|l 56.5 9 50 11.2", "mBack|l 50 6 50 13"],
  ["Back neck depth 2", "Back Neck Depth 2", "Neck & shoulder", "wBackNeck|l 57.5 8.5 54 12.5 50.5 16.5", "", "Slanting, from the neck side down to the back neckline"],
  ["Nape to neck depth front", "Nape To Neck Depth (Front)", "Neck & shoulder", "wBust|l 50 8 50 12.5", "", "Base of the neck straight down to the front neckline"],
  ["Nape to neck depth back", "Nape To Neck Depth (Back)", "Neck & shoulder", "wBack|l 50 8 50 12.5", "", "Base of the neck straight down to the back neckline"],
  ["Front neck width", "Front Neck Width", "Neck & shoulder", "wBust|l 44.5 8.5 55.5 8.5", "mBust|l 42 9.5 58 9.5", "Across the front neckline"],
  ["Back neck width", "Back Neck Width", "Neck & shoulder", "wBack|l 44.5 8.5 55.5 8.5", "mBack|l 42 9.5 58 9.5", "Across the back neckline"],
  ["Armhole", "Arm Hole", "Neck & shoulder", "wShoulder|o 64.5 20 8 2 90", "mBust|o 68 23 9 2.2 90"],
  ["Strap length", "Strap Length", "Neck & shoulder", "wBust|o 59 15.5 7 2.2 90", "", "Strap from the shoulder to the top of the bust"],
  ["Sleeve length", "Full Sleeve Length", "Sleeve & arm", "wBust|l 64 11.5 68.5 16 71 30 75 47", "arm|l 53 17 70 34 90 62"],
  ["Full sleeve round", "Full Sleeve Length Circular", "Sleeve & arm", "wBust|o 73.5 45 4 1.7", "", "Opening at the wrist end of a full sleeve"],
  ["Three fourth sleeve length", "Three fourth Sleeve Length", "Sleeve & arm", "wBust|l 64 11.5 68.5 16 70.5 28 73.5 41", "mTorso|l 66 12 73 18 77 36 82 53"],
  ["Three fourth sleeve round", "Three fourth Sleeve Length Circular", "Sleeve & arm", "wBust|o 72 40 4 1.7", "mTorso|o 79 52 4.5 2", "Opening at the end of a three-fourth sleeve"],
  ["Elbow length", "Elbow Length", "Sleeve & arm", "wBust|l 64 11.5 68.5 15.5 70 24 70.8 32", "mTorso|l 66 12 73 18 76 36"],
  ["Elbow round", "Elbow Circular", "Sleeve & arm", "wBust|o 69.3 33 3.7 1.6", "mTorso|o 74 38 4.5 2"],
  ["Cap sleeve length", "Cap Sleeve", "Sleeve & arm", "wBust|l 64 11.5 67.5 14 69 19", "mBust|l 65 11 70 14 72.5 21"],
  ["Cap sleeve round", "Cap Sleeve Circular", "Sleeve & arm", "wBust|o 67 20.5 3.9 1.6", "mBust|o 71 23 4.5 1.8"],
  ["Half sleeve length", "Sleeve Length Half", "Sleeve & arm", "wShoulder|l 68 15 69.5 22 70.2 28.5", "mTorso|l 66 12 73 18 75 31"],
  ["Bicep", "Bicep", "Sleeve & arm", "arm|o 80 50 11 6 -50"],
  ["Sleeve round", "Sleeve Round", "Sleeve & arm", "wBust|o 68.5 26 3.7 1.6", "mBust|o 72.5 28 4.5 1.8", "Around the upper arm / bicep"],
  ["Wrist", "Wrist", "Sleeve & arm", "wrist|o 45 50 10 4.5 42"],
  ["Sleeve length for suit", "Sleeve Length for Suit", "Sleeve & arm", "wTorso|l 36 11.5 31.5 16 28 34 19 66", "mHip|l 35 12 28 17 24 37 14 68", "Shoulder tip to wrist bone, arm slightly bent, for a suit"],
  ["Coat sleeve length", "Coat Sleeve Length", "Sleeve & arm", "wTorso|l 36 11.5 31.5 16 28 34 19 66", "mHip|l 35 12 28 17 24 37 14 68", "Shoulder tip to where the coat sleeve should end"],
  ["Arm length", "Arm Length", "Sleeve & arm", "mHip|l 66 10 74 17 85.5 40 71 58", "", "Shoulder tip over the bent elbow to the wrist"],
  ["Full height", "Full Height", "Lengths", "wFull|l 50 3 50 93", "mFull|l 50 3 50 93", "Head to floor, standing straight"],
  ["Shoulder to apex", "Shoulder to Apex", "Lengths", "wBust|l 59 10 57.5 18 55.5 26"],
  ["Nape to apex", "Nape to Apex", "Lengths", "wBust|l 50 8 47 18 44 27", "", "Base of the neck to the bust point"],
  ["Nape to waist front", "Nape to Waist (Front)", "Lengths", "wBust|l 50 8 50 41", "mTorso|l 50 8 50 47"],
  ["Nape to waist back", "Nape to Waist (Back)", "Lengths", "wBackLow|l 50 7 50 36", "mTorso|l 50 8 50 47"],
  ["Shoulder to waist back", "Shoulder to Waist Back", "Lengths", "wBackLow|l 41 10 41 38", "mTorso|l 39 10 39 47"],
  ["Waist length", "Waist Length", "Lengths", "wBust|l 41 10 43 22 44 37", "mTorso|l 39 10 41 30 41 47", "Shoulder to the natural waist"],
  ["Stomach length", "Stomach Length", "Lengths", "wBust|l 41 10 43.5 24 45.5 44", "mTorso|l 39 10 41 32 42 56", "Shoulder to the fullest part of the stomach"],
  ["Waist to hip", "Waist to Hip", "Lengths", "wTorso|l 44 42 44 60", "mTorso|l 42 47 42 66"],
  ["Hip length", "Hip Length", "Lengths", "wBust|l 41 9 44 24 48.5 45", "mTorso|l 39 10 41 38 43 66", "Shoulder to the hip line"],
  ["Blouse length", "Blouse Length", "Lengths", "wShoulder|l 60 10 60 32"],
  ["Kurti length", "Kurthi Height", "Lengths", "wTorso|l 44 7 44 88", "", "Shoulder to the hem of the kurti"],
  ["Shirt length", "Shirt Length", "Lengths", "wTorso|l 46 5 44 11 44 75", "mTorso|l 46 6 42 13 42 80"],
  ["Kurta length", "Kurta Length", "Lengths", "wFull|l 47 9 47 62", "mFull|l 47 9 47 64"],
  ["Jacket length", "Jacket Length", "Lengths", "wTorso|l 50 7 50 76", "mHip|l 50 7 50 80"],
  ["Sherwani length", "Sherwani Length", "Lengths", "mFull|l 47 9 47 66"],
  ["Front length", "Front Length", "Lengths", "wTorso|l 44 11 44 70", "mTorso|l 42 12 42 76"],
  ["Dress length", "Dress Length", "Lengths", "wFull|l 47 9 47 72"],
  ["Lehenga length", "Lehenga Length", "Lengths", "wFull|l 45 25 43.5 92"],
  ["Salwar length", "Salwar Length", "Lengths", "wFull|l 45 25 44 91"],
  ["Slit position", "Slit Position", "Lengths", "kurta|i 62 10 68", "", "Shoulder down to where the side slit starts"],
  ["Slit length", "Slit Length", "Lengths", "kurtaLow|l 73.5 44 74.5 87", "", "Length of the side slit"],
  ["Flare", "Flare", "Lengths", "skirt|l 7 78 28 85 50 87 72 85 93 78", "", "Round the bottom hem"],
  ["Sweep length", "Sweep Length", "Lengths", "gown|l 58 56 72 64 88 74", "", "Waist to the end of the trail at the back"],
  ["Saree draping", "Saree Draping", "Lengths", "wFull|l 55 9 51 14 44 19;l 58 22 54 33 43.5 36", "", "Over the shoulder and round the body, as the saree is worn"],
  ["Trouser waist", "Trouser Waist", "Lower body", "wTorso|o 50 48 13 3.2", "mTorso|o 50 54 17.5 3.6"],
  ["Waist bottom", "Waist Bottom", "Lower body", "wTorso|o 50 45 12.8 3.2", "mTorso|o 50 58 17.5 3.6", "Around the body where the bottom wear sits"],
  ["Hip bottom", "Hip Bottom", "Lower body", "wTorso|o 50 64 18.5 4", "mTorso|o 50 70 19 4", "Around the lowest part of the hips"],
  ["Seat", "Seat", "Lower body", "wTorso|o 50 70 19.5 4.2", "mTorso|o 50 75 20 4.2"],
  ["Bottom height", "Bottom Height", "Lower body", "wFull|l 49 28 49 91", "mFull|l 45 27 45 91", "Waist to the floor"],
  ["Thigh", "Thigh", "Lower body", "legs|o 60 25 9.5 2.6"],
  ["Thigh circular", "Thigh Circular", "Lower body", "legsOnly|o 60 23 9.5 3", "", "Around one thigh, at the top"],
  ["Thigh round", "Thigh Round", "Lower body", "legsOnly|o 50 26 18.5 3", "", "Around both thighs together"],
  ["Thigh length", "Thigh Length", "Lower body", "legsOnly|l 41 0 42 28", "", "Crotch to the top of the knee"],
  ["Above knee", "Above Knee", "Lower body", "legs|o 59 41 6.5 2.2"],
  ["Knee", "Knee", "Lower body", "legs|o 59 48 6 2.2"],
  ["Below knee", "Below Knee", "Lower body", "legs|o 59 54 6 2.2"],
  ["Calf", "Calf", "Lower body", "legs|o 59 62 6 2.2"],
  ["Ankle", "Ankle", "Lower body", "legs|o 58.5 86 3 1.4"],
  ["Bottom / cuff", "Bottom / Cuff", "Lower body", "legs|o 58.5 82 4 1.7", "", "Opening at the ankle"],
  ["Shorts length", "Shorts Length", "Lower body", "legs|l 68 4 66 42"],
  ["Knee length", "Knee Length", "Lower body", "legsOnly|l 40 0 41 48", "", "Waist to the knee"],
  ["Crotch to knee", "Crotch to Knee", "Lower body", "legs|l 66 18 64 48"],
  ["Knee to calf", "Knee to Calf", "Lower body", "legs|l 64 48 63.5 63"],
  ["Calf to ankle", "Calf to Ankle", "Lower body", "legs|l 63 65 60 84"],
  ["Inseam", "Inseam", "Lower body", "legs|l 49 16 45 50 42 86"],
  ["Outseam", "Outseam", "Lower body", "legs|l 32.5 2 37 88"],
  ["Trouser length", "Pants Length", "Lower body", "legs|l 41 0 41 88"],
  ["Waist to ankle", "Waist to Ankle", "Lower body", "wFull|l 38 26 38 88", "mFull|l 38 28 38 88"],
  ["Fly", "Fly", "Lower body", "mTorso|l 50 66 50 78", "", "Length of the front opening (fly)"],
  ["Crotch rise", "Crotch Rise", "Lower body", "legs|l 50 1 50 13"],
  ["Crotch", "Crotch", "Lower body", "side|u", "", "Front waist, between the legs, up to the back waist"],
];

export const CATALOG: CatalogItem[] = rows.map(([name, label, group, art, menArt, hint]) => ({ name, label, group, art, menArt: menArt || art, hint }));
export const CATALOG_BY_NAME = new Map(CATALOG.map((c) => [c.name.toLowerCase(), c]));
export const catalogGroup = (name: string) => CATALOG_BY_NAME.get(name.toLowerCase())?.group ?? "Other";
export const measureLabel = (name: string) => CATALOG_BY_NAME.get(name.toLowerCase())?.label ?? name;
export const CATALOG_HINTS: Record<string, string> = Object.fromEntries(CATALOG.filter((c) => c.hint).map((c) => [c.name, c.hint as string]));

/** The two lists in the order staff know them. "Name=Label" uses another label in that list. */
const ORDER: Record<PickerSet, string[]> = {
  female: ["Full height", "Kurti length", "Shirt length", "Blouse length", "Upper chest", "Chest", "Blouse chest", "Waist", "Under bust", "Stomach", "Hip", "Shoulder to apex", "Nape to apex", "Nape to waist front", "Nape to waist back", "Apex to apex", "Waist length", "Stomach length", "Waist to hip", "Shoulder to waist back", "Hip length", "Front neck depth", "Front neck depth 2", "Back neck depth", "Back neck depth 2", "Nape to neck depth front", "Nape to neck depth back", "Neck", "Shoulder", "Shoulder round", "Halter round", "Front shoulder", "Back shoulder", "Half shoulder", "Sleeve length", "Full sleeve round", "Three fourth sleeve length", "Three fourth sleeve round", "Elbow length", "Elbow round", "Cap sleeve length", "Cap sleeve round", "Bicep", "Wrist", "Half sleeve length", "Arm length", "Armhole", "Bottom height", "Shorts length", "Seat", "Hip bottom", "Waist bottom", "Thigh", "Crotch", "Calf", "Ankle", "Slit position", "Waist to ankle", "Flare", "Knee length", "Slit length", "Thigh length", "Thigh circular", "Above knee", "Below knee", "Calf to ankle", "Knee to calf", "Back neck width", "Front neck width", "Sweep length", "Strap length", "Thigh round", "Saree draping"],
  male: ["Neck", "Shoulder=Shoulder Width", "Half shoulder", "Stomach", "Chest", "Cross back", "Waist", "Coat waist", "Hip", "Shirt length", "Jacket length", "Sleeve length=Sleeve Length", "Sleeve length for suit", "Coat sleeve length", "Arm length", "Armhole", "Bicep=Biceps", "Wrist", "Seat", "Trouser length", "Waist to ankle", "Fly", "Thigh=Thighs", "Crotch", "Inseam", "Shorts length", "Above knee", "Below knee", "Crotch to knee", "Knee to calf", "Ankle", "Calf", "Calf to ankle"],
};
const listFor = (set: PickerSet) => {
  const main = ORDER[set].map((x) => {
    const [name, label] = x.split("=");
    const c = CATALOG_BY_NAME.get(name.toLowerCase())!;
    return { ...c, label: label ?? c.label, picture: set === "male" ? c.menArt : c.art };
  });
  const used = new Set(main.map((c) => c.name));
  const womenOnly = /^(w(?!rist)|kurta|skirt|gown)/;
  const more = CATALOG.filter((c) => !used.has(c.name) && !(set === "male" && womenOnly.test(c.menArt))).map((c) => ({ ...c, picture: set === "male" ? c.menArt : c.art }));
  return { main, more };
};
export const PICKER = { female: listFor("female"), male: listFor("male") };
