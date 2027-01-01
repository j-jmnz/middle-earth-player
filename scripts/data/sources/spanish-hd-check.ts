// The check of `pnpm data sync spanish-hd` for a delivery numbered in its own order: the picture of each side of a card with a side B (the quest cards among them) is held against the site's
// originals in .cache/pictures-spanish of the cards of its pack, and a file that looks more like another card than like its own is named. It reads shapes of light and dark, not text, and passes
// two prints that look alike, so the person still reads the quest cards by eye.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import sharp from "sharp";

import type { Card } from "../../../src/catalog/card-facts.ts";
import { keyOf, languageCacheDir, languagePinPath, readLanguageRows, type HdFile, type LanguageFile } from "./language-pictures.ts";

/** A card is named only when another one is closer by this much: the sides A of one quest's stages are one print, and differ by less. */
export const MARGIN = 0.02;

const WIDTH = 24;
const HEIGHT = 34;

/** A picture as a small grey grid, upright, with its mean taken off and its length made 1: the sum of the products of two is their likeness, 1 for the same picture. */
export async function shapeOf(body: Uint8Array): Promise<number[]> {
  const { width, height } = await sharp(body).metadata();
  const turned = (width ?? 0) > (height ?? 0) ? await sharp(body).rotate(90).png().toBuffer() : body;
  const data = await sharp(turned).flatten({ background: "#000000" }).greyscale().resize(WIDTH, HEIGHT, { fit: "fill" }).raw().toBuffer();
  const values = [...data];
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const centred = values.map((value) => value - mean);
  const length = Math.sqrt(centred.reduce((sum, value) => sum + value * value, 0)) || 1;
  return centred.map((value) => value / length);
}

const likeness = (a: readonly number[], b: readonly number[]): number => a.reduce((sum, value, at) => sum + value * (b[at] ?? 0), 0);

export type Suspect = { file: string; key: string; other: string };
export type SiteCheck = { compared: number; uncompared: string[]; suspects: Suspect[] };

/** The site's original of a row as the cache holds it, or null. */
function cachedOriginal(row: LanguageFile): Uint8Array | null {
  const file = path.join(languageCacheDir("spanish"), path.basename(languagePinPath("spanish", row)));
  return existsSync(file) ? new Uint8Array(readFileSync(file)) : null;
}

export type CheckSources = { rows?: readonly LanguageFile[]; original?: (row: LanguageFile) => Uint8Array | null };

/** Holds each delivered side of a card with a side B against the originals of the same side of its pack (the first two digits of the code). */
export async function checkAgainstSite(kept: readonly { row: HdFile; body: Uint8Array }[], cards: ReadonlyMap<string, Pick<Card, "back">>, sources: CheckSources = {}): Promise<SiteCheck> {
  const originals = sources.rows ?? readLanguageRows("spanish");
  const read = sources.original ?? cachedOriginal;
  const shapes = new Map<string, Promise<number[] | null>>();
  const shapeOfRow = (row: LanguageFile) => {
    const held = shapes.get(keyOf(row));
    if (held) return held;
    const body = read(row);
    const shape = body ? shapeOf(body) : Promise.resolve(null);
    shapes.set(keyOf(row), shape);
    return shape;
  };
  const out: SiteCheck = { compared: 0, uncompared: [], suspects: [] };
  for (const { row, body } of kept) {
    if (!cards.get(row.code)?.back) continue;
    const mine = originals.find((each) => keyOf(each) === keyOf(row));
    const own = mine ? await shapeOfRow(mine) : null;
    if (!own) {
      out.uncompared.push(row.file);
      continue;
    }
    const shape = await shapeOf(body);
    out.compared += 1;
    const score = likeness(shape, own);
    let best: { key: string; score: number } | null = null;
    for (const other of originals) {
      if (other.side !== row.side || other.code === row.code || other.code.slice(0, 2) !== row.code.slice(0, 2)) continue;
      const theirs = await shapeOfRow(other);
      const found = theirs ? likeness(shape, theirs) : -1;
      if (found > score + MARGIN && found > (best?.score ?? -1)) best = { key: keyOf(other), score: found };
    }
    if (best) out.suspects.push({ file: row.file, key: keyOf(row), other: best.key });
  }
  return out;
}

/** What the sync says of the check. */
export function checkLines(check: SiteCheck): { warn: string[]; info: string[] } {
  const warn =
    check.suspects.length === 0
      ? []
      : [`${check.suspects.length} file${check.suspects.length === 1 ? " looks" : "s look"} more like another card than its own: read them by eye, and give one that is wrong its line in RENUMBERED (spanish-hd.ts)\n${check.suspects.map(({ file, key, other }) => `  ${file}: taken as ${key}, looks like ${other}`).join("\n")}`];
  const info = [`${check.compared} sides of cards with a side B were compared with the site's originals`];
  if (check.uncompared.length > 0) warn.push(`${check.uncompared.length} sides of cards with a side B have no original of the site in .cache/pictures-spanish to compare with: read the quest cards by eye (pnpm data mirror pull spanish gets the originals)`);
  return { warn, info };
}
