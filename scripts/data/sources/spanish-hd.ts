import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

import sharp from "sharp";

import type { Card } from "../../../src/catalog/card-facts.ts";
import { readZip } from "../../build/upscale/zip.ts";
import { bytes, createLog, type Log } from "../../log.ts";
import { loadCards } from "../load-cards.ts";
import { combinedPin, sha256, writeRaw, type SourceFile, type SourceRecord } from "./fetch.ts";
import { eachAtOnce, hdCacheDir, keyOf, languagePinPath, readHdRows, sniffImage, type HdFile } from "./language-pictures.ts";
import { checkAgainstSite, checkLines } from "./spanish-hd-check.ts";

// The larger Spanish scans a player made (docs/architecture.md, Language pictures on every platform), from files on the machine that runs it: `pnpm data sync spanish-hd --from <zip or folder>`
// (run only when named). The delivery has no lasting URL, so each original is kept in .cache/pictures-spanish-hd as `<code>.<type>` (side B `<code>.B.<type>`), pinned with the name it came
// under and no URL, and held in the asset mirror (pnpm data mirror push spanish-hd). A later run with more files adds their rows and replaces only the rows it brings; the other rows stay.
export const SPANISH_HD_SITE = "https://github.com/j-jmnz/middle-earth-player/issues/769";
export const SPANISH_HD_NOTE = "Spanish card scans made by the GitHub user wilk09 and sent for this app in issue #769 (cycles 1 to 3 first, about 750 x 1050 px, no watermark). They have no lasting URL: the project keeps them in the asset mirror.";
const CONCURRENCY = 4;

/**
 * Eleven quest cards of the delivery carry another card's number: the seven of Flight from Moria (03070 to 03076) and four of Foundations of Stone (04114 to 04117) are numbered in the player's
 * own order, which is neither ours nor the site's (`SWAPPED`, spanish-match.ts). Each side B was read against our card. Side A is the same print on every card of its group, so it moves with its
 * side B and each of our codes gets one. 03071 is in its place. The key is the number on the file, the value our code.
 */
export const RENUMBERED: Readonly<Record<string, string>> = {
  "03070": "03075", "03072": "03073", "03073": "03074", "03074": "03070", "03075": "03076", "03076": "03072",
  "04114": "04117", "04115": "04114", "04116": "04115", "04117": "04116",
};

/** Files of the delivery that are left out, each with its reason. Side B of the delivery's 03076 is `03076b.png`, without the dot. */
export const LEFT_OUT: Readonly<Record<string, string>> = { "03076.B.png": "the site's old picture of side B of our 03076, with its watermark; the delivery's own scan of that side is 03075.b.png" };

const NAME = /^(\d{5,6})(\.?[bB])?\.(png|jpe?g|webp)$/i;

export type Delivered = { name: string; body: () => Uint8Array };
export type Refused = { file: string; reason: string };
export type HdRun = { kept: { row: HdFile; body: Uint8Array }[]; refused: Refused[]; leftOut: Refused[] };

/** The card and side a file name stands for, or why it stands for none. */
export function hdNameOf(name: string, cards: ReadonlyMap<string, Pick<Card, "back">>): { code: string; side: "A" | "B" } | { reason: string } {
  const match = NAME.exec(name);
  if (!match) return { reason: "the name is not <code>.png or <code>.B.png" };
  const code = RENUMBERED[match[1] ?? ""] ?? match[1] ?? "";
  const side = match[2] ? "B" : "A";
  const card = cards.get(code);
  if (!card) return { reason: `we have no official card ${code}` };
  if (side === "B" && !card.back) return { reason: `card ${code} has no side B` };
  return { code, side };
}

/** The type and pixels of a body that decodes as a whole picture, or why it does not. */
async function pictureOf(body: Uint8Array): Promise<ReturnType<typeof sniffImage> | { reason: string }> {
  try {
    const image = sniffImage(body);
    // The header alone would pass a file cut short.
    await sharp(body).stats();
    return image;
  } catch (error) {
    return { reason: `not a picture (${error instanceof Error ? error.message.split("\n")[0] : "unreadable"})` };
  }
}

/** Reads each delivered file as a picture of one side of one of our cards: kept, refused with the reason, or left out by the table. Two files of one card and side: the first by name is kept. */
export async function readHdFiles(files: readonly Delivered[], cards: ReadonlyMap<string, Pick<Card, "back">>): Promise<HdRun> {
  const run: HdRun = { kept: [], refused: [], leftOut: [] };
  const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name));
  const results: ({ row: HdFile; body: Uint8Array } | Refused)[] = [];
  await eachAtOnce(
    sorted.map((file, index) => ({ file, index })),
    CONCURRENCY,
    async ({ file, index }) => {
      const out = (reason: string) => void (results[index] = { file: file.name, reason });
      const left = LEFT_OUT[file.name];
      if (left !== undefined) {
        run.leftOut.push({ file: file.name, reason: left });
        return;
      }
      const card = hdNameOf(file.name, cards);
      if ("reason" in card) return out(card.reason);
      const body = file.body();
      const image = await pictureOf(body);
      if ("reason" in image) return out(image.reason);
      results[index] = { row: { ...card, file: file.name, sha256: sha256(body), size: body.byteLength, width: image.width, height: image.height, type: image.type }, body };
    },
  );
  const taken = new Map<string, string>();
  for (const result of results) {
    if (!result) continue;
    if ("reason" in result) {
      run.refused.push(result);
      continue;
    }
    const key = keyOf(result.row);
    const first = taken.get(key);
    if (first !== undefined) run.refused.push({ file: result.row.file, reason: `${first} is the same card and side (${key})` });
    else {
      taken.set(key, result.row.file);
      run.kept.push(result);
    }
  }
  return run;
}

/** The earlier rows with each card and side of `next` in its place, in code and side order. */
export function mergeHdRows(previous: readonly HdFile[], next: readonly HdFile[]): HdFile[] {
  const byKey = new Map(previous.map((row) => [keyOf(row), row]));
  for (const row of next) byKey.set(keyOf(row), row);
  return [...byKey.values()].sort((a, b) => a.code.localeCompare(b.code) || a.side.localeCompare(b.side));
}

// The files of a delivery by their name without folders. Hidden files and the `__MACOSX` folder an archiver adds are no part of it.
export function deliveredFiles(from: string): Delivered[] {
  if (!existsSync(from)) throw new Error(`${from} does not exist`);
  const hidden = (relative: string) => relative.split(/[\\/]/).some((part) => part.startsWith(".") || part === "__MACOSX");
  if (statSync(from).isDirectory()) {
    return (readdirSync(from, { recursive: true }) as string[])
      .filter((relative) => !hidden(relative) && statSync(path.join(from, relative)).isFile())
      .map((relative) => ({ name: path.basename(relative), body: () => new Uint8Array(readFileSync(path.join(from, relative))) }));
  }
  // Node reads at most 2 GiB in one piece; a larger delivery is unpacked first and named as a folder.
  return [...readZip(readFileSync(from))].filter(([name]) => !hidden(name)).map(([name, body]) => ({ name: path.basename(name), body: () => body }));
}

/** The record of the source: data/raw/spanish-hd/files.json plus a pin for each row's original, whose `url` is the name it was delivered under (no address). */
export function hdRecord(rows: readonly HdFile[], previous: SourceRecord | undefined, writeRows: (relative: string, url: string, body: string) => SourceFile = writeRaw): SourceRecord {
  const raw = writeRows("spanish-hd/files.json", SPANISH_HD_SITE, `${JSON.stringify({ files: rows }, null, 2)}\n`);
  const originals = rows.map((row) => ({ path: languagePinPath("spanish-hd", row), url: row.file, sha256: row.sha256, bytes: row.size })).sort((a, b) => a.path.localeCompare(b.path));
  const files = [raw, ...originals];
  const pin = { kind: "sha256" as const, value: combinedPin(files) };
  // The same files give the same record, so a second run on another machine changes nothing in git.
  return { id: "spanish-hd", site: SPANISH_HD_SITE, note: SPANISH_HD_NOTE, pin, fetchedAt: previous?.pin.value === pin.value ? previous.fetchedAt : new Date().toISOString(), files };
}

export async function syncSpanishHd(log: Log = createLog("spanish-hd"), run: { from?: string | null; previous?: SourceRecord | undefined } = {}): Promise<SourceRecord> {
  if (!run.from) throw new Error("pnpm data sync spanish-hd needs --from <zip or folder>");
  const cards = new Map(loadCards().filter((card) => card.origin === undefined).map((card) => [card.code, card]));
  const files = deliveredFiles(run.from);
  log.info(`${files.length} files in ${run.from}`);
  const read = await readHdFiles(files, cards);
  for (const { file, reason } of read.leftOut) log.info(`${file} is left out: ${reason}`);
  if (read.refused.length > 0) log.warn(`${read.refused.length} file${read.refused.length === 1 ? " is" : "s are"} refused:\n${read.refused.map(({ file, reason }) => `  ${file}: ${reason}`).join("\n")}`);
  if (read.kept.length === 0) throw new Error(`${run.from} holds no picture of a card`);
  const dir = hdCacheDir();
  mkdirSync(dir, { recursive: true });
  for (const { row, body } of read.kept) writeFileSync(path.join(dir, path.basename(languagePinPath("spanish-hd", row))), body);
  const check = checkLines(await checkAgainstSite(read.kept, cards));
  for (const line of check.warn) log.warn(line);
  for (const line of check.info) log.info(line);
  const rows = mergeHdRows(readHdRows(), read.kept.map(({ row }) => row));
  log.info(`${read.kept.length} pictures kept (${bytes(read.kept.reduce((sum, { row }) => sum + row.size, 0))}); the source holds ${rows.length}`);
  return hdRecord(rows, run.previous);
}
