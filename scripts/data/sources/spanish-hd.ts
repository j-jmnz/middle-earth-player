import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

import sharp from "sharp";

import type { Card } from "../../../src/catalog/card-facts.ts";
import { zipEntries } from "../../build/upscale/zip.ts";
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
 * Eleven quest cards of the first delivery carry another card's number: the seven of Flight from Moria (03070 to 03076) and four of Foundations of Stone (04114 to 04117) are numbered in the
 * player's own order, which is neither ours nor the site's (`SWAPPED`, spanish-match.ts). Each side B was read against our card. Side A is the same print on every card of its group, so it moves
 * with its side B and each of our codes gets one. 03071 is in its place. A file is moved only when its name and its SHA-256 are both listed (the file's name, then our code), so a later file of
 * that name with other bytes, a corrected one, is taken by its name and named in the log. Side B of the delivery's 03076 is `03076b.png`, without the dot.
 */
export const RENUMBERED: Readonly<Record<string, readonly [code: string, sha256: string]>> = {
  "03070.png": ["03075", "0bab12402bf6debad77cb87eba1769b9693ccdc4c5d58351f7b5e4fe8c8da65b"],
  "03070.b.png": ["03075", "398c9ae9943fda1f868129b779365364169d4fdc441a66710f4dba2297b9537a"],
  "03072.png": ["03073", "710f876547a836260fc4b28444974f9ee96f7c07b3a574498f74c723d5428369"],
  "03072.b.png": ["03073", "289b204583ee09f463018430c10f34b99396a8d84c2089528412eae564179373"],
  "03073.png": ["03074", "67f10ee4c5b04014629d37f9ed989fd8d7e5d91f51906620bca2e4289e31970a"],
  "03073.b.png": ["03074", "17c0c1d908a691fb22e1078dc4e7013502aeb18f0b4608bc0042e6d1c88cfdfa"],
  "03074.png": ["03070", "d8385ce3fd1ef4dea866a72ff09a540f45de1f560d8ee140187c17c2900f6c6b"],
  "03074.b.png": ["03070", "1e4742e239f8fefdbd134e39d12a171a861751a2e8243a16ac0645741fee7c71"],
  "03075.png": ["03076", "5488090ccb42298c17a7a27e5507b1a43cd1200b2c1f20f4d1e55de928a82bcb"],
  "03075.b.png": ["03076", "9c46cfdd0b0d397595d830bc0c62777e00cbc091ab4d4108030458976bbb08ba"],
  "03076.png": ["03072", "70071488724b571ae8591f013b403627a66379021c6405db9f344f8155e7cacc"],
  "03076b.png": ["03072", "9497e2367587818d69a1532f554b92de9579bf985213de7c757cec5c53ae1878"],
  "04114.png": ["04117", "05ad7000dabdd9b97a2e682e225a1ca5ffc82c69286c0654e5d787583e3722c7"],
  "04114.b.png": ["04117", "c4634bd5470ce51009c8995349752ea40e5b7ae1aa2cff5cc9331d6f652968c3"],
  "04115.png": ["04114", "32f80a1e7223f14017ab05121d39fefb1fbffc790368f7d55633061caf647126"],
  "04115.b.png": ["04114", "723d16f934fd5d98c5727962b22cdcc09fab73b9b75601e6ae67454c3ea07726"],
  "04116.png": ["04115", "e9f8e6bb6a7bdc48ad91b1b4399b4648df70f533b1b8f2503f972dd8e3271e11"],
  "04116.b.png": ["04115", "78ac399803b9e563aab31dec17991ea187dcc94e460b728b0921b6d06ccb113d"],
  "04117.png": ["04116", "2fdcc00bbfe55b202408400b91980d082662656dcfd34b4c511972242437b4ef"],
  "04117.b.png": ["04116", "5e5ace3eddba0f8b38234c43f6e0a395b6e1ff5077915d58eafcefc41a46a40f"],
};

/** Files of the first delivery that are left out, each with its SHA-256 and reason. */
export const LEFT_OUT: Readonly<Record<string, { sha256: string; reason: string }>> = {
  "03076.B.png": { sha256: "24a72910ace92a67e93cd6156ce363adf911bccdb8f340466f402965b6f139a1", reason: "the site's old picture of side B of our 03076, with its watermark; the delivery's own scan of that side is 03075.b.png" },
};

/** No card scan is this large; a larger entry of a zip is refused and not unpacked. */
export const SCAN_LIMIT = 64 * 1024 * 1024;

const NAME = /^(\d{5,6})(\.?[bB])?\.(png|jpe?g|webp)$/i;

export type Delivered = { name: string; body: () => Uint8Array };
export type Refused = { file: string; reason: string };
export type HdRun = { kept: { row: HdFile; body: Uint8Array }[]; refused: Refused[]; leftOut: Refused[]; /** Files whose name `RENUMBERED` or `LEFT_OUT` lists, with other bytes. */ listed: string[] };

/** The card and side a file stands for, by its name and, for a renumbered one, its SHA-256; or why it stands for none. */
export function hdNameOf(name: string, hash: string, cards: ReadonlyMap<string, Pick<Card, "back">>): { code: string; side: "A" | "B" } | { reason: string } {
  const match = NAME.exec(name);
  if (!match) return { reason: "the name is not <code>.png or <code>.B.png" };
  const moved = RENUMBERED[name];
  const code = moved?.[1] === hash ? moved[0] : (match[1] ?? "");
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
  const run: HdRun = { kept: [], refused: [], leftOut: [], listed: [] };
  const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name));
  const results: ({ row: HdFile; body: Uint8Array } | Refused)[] = [];
  await eachAtOnce(
    sorted.map((file, index) => ({ file, index })),
    CONCURRENCY,
    async ({ file, index }) => {
      const out = (reason: string) => void (results[index] = { file: file.name, reason });
      let body: Uint8Array;
      try {
        body = file.body();
      } catch (error) {
        return out(error instanceof Error ? error.message : "unreadable");
      }
      const hash = sha256(body);
      const left = LEFT_OUT[file.name];
      if (left?.sha256 === hash) {
        run.leftOut.push({ file: file.name, reason: left.reason });
        return;
      }
      const listed = RENUMBERED[file.name];
      if (left !== undefined || (listed !== undefined && listed[1] !== hash)) run.listed.push(file.name);
      const card = hdNameOf(file.name, hash, cards);
      if ("reason" in card) return out(card.reason);
      const image = await pictureOf(body);
      if ("reason" in image) return out(image.reason);
      results[index] = { row: { ...card, file: file.name, sha256: hash, size: body.byteLength, width: image.width, height: image.height, type: image.type }, body };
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

// The files of a delivery by their name without folders. Hidden files and the `__MACOSX` folder an archiver adds are no part of it; a path of a zip with a `.` or `..` part past a leading `./` is skipped and named.
export function deliveredFiles(from: string, log: Pick<Log, "warn">): Delivered[] {
  if (!existsSync(from)) throw new Error(`${from} does not exist`);
  const hidden = (relative: string) => relative.split(/[\\/]/).some((part) => part.startsWith(".") || part === "__MACOSX");
  if (statSync(from).isDirectory()) {
    return (readdirSync(from, { recursive: true }) as string[])
      .filter((relative) => !hidden(relative) && statSync(path.join(from, relative)).isFile())
      .map((relative) => ({ name: path.basename(relative), body: () => new Uint8Array(readFileSync(path.join(from, relative))) }));
  }
  // Node reads at most 2 GiB in one piece; a larger delivery is unpacked first and named as a folder.
  return zipEntries(readFileSync(from), SCAN_LIMIT).flatMap((entry) => {
    const name = entry.name.replace(/^(\.\/)+/, "");
    if (name.split(/[\\/]/).some((part) => part === "." || part === "..")) {
      log.warn(`the zip entry ${entry.name} is skipped: its path has a . or .. part`);
      return [];
    }
    return hidden(name) ? [] : [{ name: path.basename(name), body: entry.read }];
  });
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
  const files = deliveredFiles(run.from, log);
  log.info(`${files.length} files in ${run.from}`);
  const read = await readHdFiles(files, cards);
  for (const { file, reason } of read.leftOut) log.info(`${file} is left out: ${reason}`);
  if (read.refused.length > 0) log.warn(`${read.refused.length} file${read.refused.length === 1 ? " is" : "s are"} refused:\n${read.refused.map(({ file, reason }) => `  ${file}: ${reason}`).join("\n")}`);
  if (read.listed.length > 0) log.warn(`${read.listed.join(", ")}: the first delivery numbered a file of this name otherwise, and these bytes are others, so each is taken by its name: read it by eye`);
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
