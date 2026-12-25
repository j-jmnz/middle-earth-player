import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { PLAYMATS, type Playmat } from "../../../src/ui/playmats/playmats.ts";
import type { Log } from "../../log.ts";
import { PLAYMAT_CACHE_DIR } from "../paths.ts";
import { combinedPin, fetchBytesRetrying, sha256, type SourceFile, type SourceRecord } from "./fetch.ts";

// The five official playmats Fantasy Flight Games sold for the game in 2018 (MES01 to MES05; issue 550). FFG's own product pages and pictures are gone, so the largest
// picture online is a shop's: Noble Knight's product photo, 1500 px square, the mat on white. `pnpm data sync playmats` pins them; `pnpm assets playmats` cuts, grades and
// packs them (scripts/build/pack-playmats.ts). Shown only, never read for text. Run only when named.
export const PLAYMAT_SOURCE = "playmats";
export const PLAYMAT_SITE = "https://www.nobleknight.com";

/** Each mat's product code, which the shop's picture is named by. */
export const PLAYMAT_CODES: Readonly<Record<Playmat, string>> = { fellowship: "mes01", hobbit: "mes02", "flame-of-the-west": "mes03", "black-riders": "mes04", "on-the-doorstep": "mes05" };

export const playmatUrl = (mat: Playmat): string => `https://image.nobleknight.com/f/jpg1500/ffg${PLAYMAT_CODES[mat]}.jpg`;
/** A mat's path in data/sources.json, and its file name in the cache. */
export const playmatPin = (mat: Playmat): string => `playmats/${mat}.jpg`;
export const playmatCachePath = (mat: Playmat, dir: string = PLAYMAT_CACHE_DIR): string => path.join(dir, `${mat}.jpg`);

const isJpeg = (body: Uint8Array): boolean => body[0] === 0xff && body[1] === 0xd8 && body[2] === 0xff;

/** `pnpm data sync playmats`: fetches each picture into the cache and records its pin. */
export async function syncPlaymats(log: Log, get: (url: string) => Promise<Uint8Array> = (url) => fetchBytesRetrying(url, 60_000, log), dir: string = PLAYMAT_CACHE_DIR): Promise<SourceRecord> {
  mkdirSync(dir, { recursive: true });
  const files: SourceFile[] = [];
  for (const mat of PLAYMATS) {
    const url = playmatUrl(mat);
    const body = await get(url);
    // The shop answers an unknown picture with a page.
    if (!isJpeg(body)) throw new Error(`${url} is not a JPEG picture`);
    writeFileSync(playmatCachePath(mat, dir), body);
    files.push({ path: playmatPin(mat), url, sha256: sha256(body), bytes: body.byteLength });
  }
  return { id: PLAYMAT_SOURCE, site: PLAYMAT_SITE, pin: { kind: "sha256", value: combinedPin(files) }, fetchedAt: new Date().toISOString(), files };
}
