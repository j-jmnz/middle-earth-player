import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { PLAYMATS, type Playmat } from "../../../src/ui/playmats/playmats.ts";
import type { Log } from "../../log.ts";
import { PLAYMAT_CACHE_DIR } from "../paths.ts";
import { combinedPin, fetchBytesRetrying, sha256, type SourceFile, type SourceRecord } from "./fetch.ts";

// The five official playmats Fantasy Flight Games sold for the game in 2018 (MES01 to MES05; issue 550). FFG's own product pages and pictures are gone. The sharpest
// pictures online are the ones on Amazon's listings: the four paintings at 1707 x 1000 px, the mat to its edges, and the map at 1000 px square, the mat on white. A larger
// file is not always a sharper one: a shop's photos of 1500 px are stretched from smaller ones. `pnpm data sync playmats` pins them; `pnpm assets playmats` cuts, grades and
// packs them (scripts/build/pack-playmats.ts). Shown only, never read for text. Run only when named.
export const PLAYMAT_SOURCE = "playmats";
export const PLAYMAT_SITE = "https://www.amazon.com";

/** Each mat's picture on its Amazon listing (MES01 B07CRNPH37, MES03 B07DH2B5J9, MES02 B07FS2CW43, MES04 B07FS5W9HT, MES05 B07DH1GXNW), at the size it was uploaded. */
const PICTURES: Readonly<Record<Playmat, string>> = { fellowship: "61HGOmRF2sL", hobbit: "61f9d0bzd8L", "flame-of-the-west": "611EjEFGXFL", "black-riders": "61pldFkNI7L", "on-the-doorstep": "619NmHwoY1L" };

export const playmatUrl = (mat: Playmat): string => `https://m.media-amazon.com/images/I/${PICTURES[mat]}.jpg`;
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
    // The site may answer an unknown picture with a page.
    if (!isJpeg(body)) throw new Error(`${url} is not a JPEG picture`);
    writeFileSync(playmatCachePath(mat, dir), body);
    files.push({ path: playmatPin(mat), url, sha256: sha256(body), bytes: body.byteLength });
  }
  return { id: PLAYMAT_SOURCE, site: PLAYMAT_SITE, pin: { kind: "sha256", value: combinedPin(files) }, fetchedAt: new Date().toISOString(), files };
}
