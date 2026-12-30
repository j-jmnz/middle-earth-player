import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Card } from "../../../src/catalog/card-facts.ts";
import { bytes, createLog, type Log } from "../../log.ts";
import { loadCards } from "../load-cards.ts";
import { pinsByCode } from "../printed/fan-made-pins.ts";
import { alepKey, ALEP_PICTURES_FOLDER, ALEP_SITE, languagePictures } from "./alep.ts";
import { combinedPin, fetchBytesRetrying, sha256, writeRaw, type SourceFile, type SourceRecord } from "./fetch.ts";
import { driveFileUrl, listDriveTree, type DriveFile } from "./jvzijp.ts";
import { eachAtOnce, keepOriginals, keyOf, languageCacheDir, languagePinPath, languageRow, readLanguageRows, renderLanguageRaw, type LanguageFile } from "./language-pictures.ts";

// A Long-extended Party's own Spanish card pictures (docs/architecture.md, Language pictures on every platform): the `.Spanish` folders of the Drive folder the `alep` source reads its English ones from. A file's uuid is the
// card's id in every language, so a picture is its card's with no title or number to compare. The originals are kept beside the official Spanish ones (`.cache/pictures-spanish`), under the card's code, and the rows of
// data/raw/alep-spanish/files.json join theirs in `pnpm assets language`. A source of its own, since its record carries the publisher and the licence. Run only when named (`pnpm data sync alep-spanish`).
export const ALEP_SPANISH = "alep-spanish";
const LANGUAGE = "Spanish";
const CONCURRENCY = 6;

/** One picture to fetch: our card's code and side, and its file on the Drive. */
export type AlepSpanishFile = { code: string; side: "A" | "B"; url: string; file: string };

/** The Spanish file of each side of each fan-made card, by code and side; a card whose set has no Spanish folder has none. A Spanish file with no uuid in its name throws. */
export function alepSpanishFiles(listing: readonly DriveFile[], cards: readonly Pick<Card, "code" | "origin" | "printings">[]): AlepSpanishFile[] {
  const { pictures, unmatched } = languagePictures(listing, LANGUAGE);
  if (unmatched.length > 0) throw new Error(`${unmatched.length} files of a Spanish folder are not named <name>----<uuid>.png: ${unmatched.slice(0, 5).join(", ")}`);
  const byCode = pinsByCode(new Map(pictures.map((picture) => [alepKey(picture), picture])), cards.filter((card) => card.origin?.publisher === "alep"));
  return [...byCode]
    .map(([key, picture]): AlepSpanishFile => ({ code: key.slice(0, -2), side: picture.side, url: driveFileUrl(picture.file.id), file: picture.file.path }))
    .sort((a, b) => a.code.localeCompare(b.code) || a.side.localeCompare(b.side));
}

/** The earlier row of a file whose original is still in the cache at its hash, so a rerun does not fetch it again. */
export function keptRow(wanted: AlepSpanishFile, earlier: ReadonlyMap<string, LanguageFile>, dir: string): LanguageFile | null {
  const row = earlier.get(keyOf(wanted));
  if (!row || row.url !== wanted.url) return null;
  const cached = path.join(dir, path.basename(languagePinPath("spanish", row)));
  return existsSync(cached) && sha256(readFileSync(cached)) === row.sha256 ? row : null;
}

export async function syncAlepSpanish(log: Log = createLog(ALEP_SPANISH)): Promise<SourceRecord> {
  const listing = await listDriveTree(ALEP_PICTURES_FOLDER, log);
  const cards = loadCards().filter((card) => card.origin?.publisher === "alep");
  const wanted = alepSpanishFiles(listing, cards);
  if (wanted.length === 0) throw new Error(`The Drive folder ${ALEP_PICTURES_FOLDER} holds no Spanish picture of our cards: ${listing.length} files in all`);
  log.info(`${wanted.length} Spanish pictures of ${new Set(wanted.map((file) => file.code)).size} of ${new Set(cards.map((card) => card.code)).size} cards`);
  const dir = languageCacheDir("spanish");
  const earlier = new Map(readLanguageRows(ALEP_SPANISH).map((row) => [keyOf(row), row]));
  const rows: LanguageFile[] = [];
  const originals: SourceFile[] = [];
  const tick = log.progress(wanted.length, "picture");
  await eachAtOnce(wanted, CONCURRENCY, async (file) => {
    const kept = keptRow(file, earlier, dir);
    if (kept) {
      rows.push(kept);
      originals.push({ path: languagePinPath("spanish", kept), url: kept.url, sha256: kept.sha256, bytes: kept.size });
      tick(`${keyOf(file)} cached`);
      return;
    }
    const body = await fetchBytesRetrying(file.url, 300_000, log);
    let row: LanguageFile;
    try {
      row = languageRow(file, body);
    } catch (error) {
      // Drive answers a quota or sign-in page as HTML.
      throw new Error(`${keyOf(file)}: ${file.url} (${file.file}) is not a picture`, { cause: error });
    }
    originals.push(...keepOriginals("spanish", [{ row, body }], dir));
    rows.push(row);
    tick(`${keyOf(file)} ${bytes(row.size)}`);
  });
  const files = [writeRaw(`${ALEP_SPANISH}/files.json`, ALEP_SITE, renderLanguageRaw(rows)), ...originals.sort((a, b) => a.path.localeCompare(b.path))];
  return { id: ALEP_SPANISH, site: ALEP_SITE, pin: { kind: "sha256", value: combinedPin(files) }, fetchedAt: new Date().toISOString(), files };
}
