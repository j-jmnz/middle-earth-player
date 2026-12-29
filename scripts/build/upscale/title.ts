// The title check of the Spanish upscale (docs/development.md, Fan-made pictures in a build). The model can redraw a small-caps letter (a title that read "...NUBLADAS" came back "...NUOBLADAS"), so the title of the
// upscaled picture and of the plain resize are each read by OCR in the title band and held against the card's Spanish name; the upscaled picture is kept only when its title is as close to the name as the plain
// one's and close in itself. The band is a box of the picture by the card's layout.

/** A title band: the box as fractions of the picture, and the quarter turns (degrees clockwise) that make its text upright. */
export type Band = { x0: number; y0: number; x1: number; y1: number; turn?: 90 | 270 };

const UNDER_THE_ART: Band = { x0: 0.2, y0: 0.597, x1: 0.9, y1: 0.635 };
// A quest or an encounter side quest is a card on its side.
const QUEST: Band = { x0: 0.2, y0: 0.05, x1: 0.92, y1: 0.105 };
const OBJECTIVE: Band = { x0: 0.2, y0: 0.045, x1: 0.85, y1: 0.105 };

/**
 * Hero, ally and enemy share a banner under the art; an attachment, a location, an objective and a quest have their bar at the top; an event and a treachery have their title up the left side. A player side quest, a contract,
 * a treasure or a campaign card (the site names none) has no band and is not checked.
 */
export const BANDS: Readonly<Record<string, Band>> = {
  hero: UNDER_THE_ART,
  ally: UNDER_THE_ART,
  enemy: UNDER_THE_ART,
  "ship-enemy": UNDER_THE_ART,
  location: { x0: 0.17, y0: 0.045, x1: 0.83, y1: 0.088 },
  treachery: { x0: 0.08, y0: 0.15, x1: 0.135, y1: 0.5, turn: 90 },
  quest: QUEST,
  "encounter-side-quest": QUEST,
  objective: OBJECTIVE,
  "ship-objective": OBJECTIVE,
  attachment: { x0: 0.2, y0: 0.035, x1: 0.82, y1: 0.095 },
  event: { x0: 0.045, y0: 0.03, x1: 0.135, y1: 0.56, turn: 90 },
};

export const bandOf = (type: string): Band | undefined => BANDS[type];

/** The integer box of a band in a picture of width x height pixels. */
export function bandPixels(band: Band, width: number, height: number): { left: number; top: number; width: number; height: number } {
  const left = Math.max(0, Math.floor(band.x0 * width));
  const top = Math.max(0, Math.floor(band.y0 * height));
  return { left, top, width: Math.min(width - left, Math.ceil((band.x1 - band.x0) * width)), height: Math.min(height - top, Math.ceil((band.y1 - band.y0) * height)) };
}

/** A title for comparison: letters and digits only, upper case, accents folded (the OCR drops and adds accents freely), spaces and punctuation gone. */
export function normalizeTitle(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase().replace(/[^\p{L}\p{N}]/gu, "");
}

/** The Levenshtein distance of two strings. */
export function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) next.push(Math.min((row[j] ?? 0) + 1, (next[j - 1] ?? 0) + 1, (row[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1)));
    row = next;
  }
  return row[b.length] ?? 0;
}

/**
 * The distance of an OCR text to a name: the edit distance of the name to the closest stretch of the text (a band can hold a glyph, a star or a stray mark at either end, which cost nothing), after both are normalised. It is
 * zero for a title read right and rises by one for each wrong, lost or extra letter inside the title.
 */
export function titleDistance(read: string, name: string): number {
  const want = normalizeTitle(name);
  const got = normalizeTitle(read);
  let column = Array.from({ length: want.length + 1 }, (_, index) => index);
  let best = column[want.length] ?? 0;
  for (let j = 1; j <= got.length; j += 1) {
    const next = [0];
    for (let i = 1; i <= want.length; i += 1) next.push(Math.min((column[i] ?? 0) + 1, (next[i - 1] ?? 0) + 1, (column[i - 1] ?? 0) + (want[i - 1] === got[j - 1] ? 0 : 1)));
    column = next;
    best = Math.min(best, column[want.length] ?? 0);
  }
  return best;
}

/** The reading of a band closest to the name, and its distance. */
export function bestReading(reads: readonly string[], name: string): { text: string; distance: number } {
  let best = { text: reads[0] ?? "", distance: titleDistance(reads[0] ?? "", name) };
  for (const text of reads.slice(1)) {
    const distance = titleDistance(text, name);
    if (distance < best.distance) best = { text, distance };
  }
  return best;
}

export type Choice = { chosen: "ai" | "plain"; reason: string; aiDistance: number | null; plainDistance: number | null };

/** The largest distance an upscaled title may have and be kept. */
export const MAX_AI_DISTANCE = 1;

/** Keeps the upscaled picture only when it has a name, a band and its title reads no further from the name than the plain one's, and at most MAX_AI_DISTANCE away; otherwise the plain picture. */
export function choosePicture(name: string | undefined, reads: { ai: string; plain: string } | null): Choice {
  if (!name) return { chosen: "plain", reason: "no name", aiDistance: null, plainDistance: null };
  if (!reads) return { chosen: "plain", reason: "no title band for the card's type", aiDistance: null, plainDistance: null };
  const aiDistance = titleDistance(reads.ai, name);
  const plainDistance = titleDistance(reads.plain, name);
  if (aiDistance > plainDistance) return { chosen: "plain", reason: "the upscaled title reads further from the name", aiDistance, plainDistance };
  if (aiDistance > MAX_AI_DISTANCE) return { chosen: "plain", reason: "the upscaled title is too far from the name", aiDistance, plainDistance };
  return { chosen: "ai", reason: "the upscaled title matches the name", aiDistance, plainDistance };
}
