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

// The larger Spanish card pictures a player sent (docs/architecture.md, Language pictures on every platform), from files on the machine that runs it: `pnpm data sync spanish-hd --from <zip or folder>`
// (run only when named). The delivery has no lasting URL, so each original is kept in .cache/pictures-spanish-hd as `<code>.<type>` (side B `<code>.B.<type>`), pinned with the name it came
// under and no URL, and held in the asset mirror (pnpm data mirror push spanish-hd). A later run with more files adds their rows and replaces only the rows it brings; the other rows stay.
export const SPANISH_HD_SITE = "https://github.com/j-jmnz/middle-earth-player/issues/769";
export const SPANISH_HD_NOTE = "Spanish card pictures prepared by Wilk from PDFs (who scanned them is unknown) and sent for this app in issue #769 (cycles 1 to 3 first, then the Core Set, The Dark of Mirkwood and cycles 4 and 5; about 750 x 1050 px, no watermark). They have no lasting URL: the project keeps them in the asset mirror.";
const CONCURRENCY = 4;

/**
 * Files that carry another card's number, each read against our card (its name, printed number and set). In the first delivery, eleven quest cards: the seven of Flight from Moria (03070 to 03076)
 * and four of Foundations of Stone (04114 to 04117) are numbered in the player's own order, which is neither ours nor the site's (`SWAPPED`, spanish-match.ts). Side A is the same print on every
 * card of its group, so it moves with its side B and each of our codes gets one; 03071 is in its place, and side B of the delivery's 03076 is `03076b.png`, without the dot. In the second: names
 * with a digit too many or too few, two pairs of cards swapped, and side B of Protect the Innocent's card, which is our own card 100158 (its side A). A file is moved only when its name and its
 * SHA-256 are both listed (the file's name, then our code, the hash, and the side when it is not the name's), so a later file of that name with other bytes, a corrected one, is taken by its name
 * and named in the log.
 */
export const RENUMBERED: Readonly<Record<string, readonly [code: string, sha256: string, side?: "A" | "B"]>> = {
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
  // The second delivery.
  "001034.png": ["01034", "557a56bb9d0173f744947c8e1c6a9ae951f6be5650c84b070bdcf44b887c41e7"],
  "001138.png": ["01138", "2b5a2ae737d9ce7aa7b1e503a731eef41e8d9ca32393eea423056f55519a7f62"],
  "09001.png": ["09002", "ea2607e8e22657fd6dcc7c37b4cfc804878e4f0b31fc34ce55520bb8e294ac25"],
  "09002.png": ["09001", "c31c9b0d613d0deac5c732ae385a9ff4352d434fd526c70edf8bc85fc6767009"],
  "10011.png": ["10012", "5155fbbced796e79d402cf3418da79860856900548c2bd0f40fab7f16d9b0c46"],
  "10012.png": ["10011", "3b33e2822f0164a8c966691bd749804b391f6c9bfc9e64a87d59d5c050ae4cc9"],
  "100101.png": ["10101", "90a8823dc343d80ec025579142bc0d49a882a9f86f3f5eef9aa4dd88d0923973"],
  "100102.png": ["10102", "db343611b8efb3fb25f494997b4933cb90a7a78b5f2264a4c04074cccaf8b229"],
  "100103.png": ["10103", "5b7bef48006dbb0170bb9fc0872ecfb4033da8c07725d490f7f3e3e5bcf9bc72"],
  "100104.png": ["10104", "5a6cf1373c33b147159248c08bfc539d097c1b5200819cfcb7e9b3d1c9856753"],
  "100105.png": ["10105", "e08353c00ea3016c2059868bfa602d6009f495740ac5a9c492df864d404726ae"],
  "100106.png": ["10106", "0c817304861de6dd5d4cd9c440f9cf2c6ff6ffac0c8b12c0407a419523b0b700"],
  "100107.png": ["10107", "e94cda75d7a32506b68b7f3d9f326ab3e9cf3b768786699b88653b456c4a3480"],
  "100108.png": ["10108", "ec020049cbacd44203f63a795c2d6a31781a53d95d3ef3f4956aa78b72a8af20"],
  "100120.png": ["10120", "dd1f8b8a59acb9320511abef167badc0527096c9f95ec5b0798a4fdd1c52b9e1"],
  "100157.png": ["10157", "b0e8ca52b486cf064945029ad97765f4d762d101e3ae3060d9b7425d7136ddaa"],
  "100158.png": ["10158", "1485f014d4df1ec049c89196714e6a2d39298a641babdb971b6df9412710fccc"],
  "100158.b.png": ["100158", "ef013fceb36389b0c98f3b286b6744768642896acd0957670262dc49f23812c8", "A"],
  "100160.png": ["10160", "1e5253dd546f0e8b7b12251c38c6b5242cdbe4cf5acd9a85d3239f9c3101f13b"],
  "100161.png": ["10161", "ba5be5699b7b221c12612ce1687de1549722698889372891f70b68d88d55daf6"],
  "100162.png": ["10162", "7a0d7ebb3009fd2f780f240e3683e6d8dd574aec6096343bb5ba13f86a017490"],
  "100163.png": ["10163", "241937bf0c5845a4bf069d6ae3b757d5e09ffa546ff84ca3ed2e7f1949c4450a"],
  "100164.png": ["10164", "ab64a70bca70962e721bbf196caaa13670778ffd98838a21b8a09122cced5b5e"],
  "10158.png": ["101158", "709809837d7bdbf3c35fdcfa7a1c2a077424168e967e6f2de3af2130a4aa4d51"],
  "10160.png": ["101160", "4135247f407e1dcfc43961fe6c8388a60fb6fbbf7f8afc8dc26ac49eaae70650"],
  "10161.png": ["101161", "1383f472c2142d2bda0cd600bb741289e08558be64ea53c6c93e7a880aa804dd"],
  "10162.png": ["101162", "e4acc5771329cb6544dbfac729dc8986249b3d28c95a993ef520a607e8a638fe"],
  "10163.png": ["101163", "0bd33a9eb19a8ce3958a67ea7e0738f40d89c4cfd8a07ee019d6576793121995"],
  "10164.png": ["101164", "52db27c3ebb2fe74d76e8d5c91b3b7e009924ba93b7bcfa0b641704eb5aedc03"],
};

/** Files of a delivery that are left out, each with its SHA-256 and reason. */
export const LEFT_OUT: Readonly<Record<string, { sha256: string; reason: string }>> = {
  "03076.B.png": { sha256: "24a72910ace92a67e93cd6156ce363adf911bccdb8f340466f402965b6f139a1", reason: "the site's old picture of side B of our 03076, with its watermark; the delivery's own scan of that side is 03075.b.png" },
  "09071.b.png": { sha256: "28e7b10e5f877d5c8a83e406e7444e8acbea50d7697bd73cfff46f5bc72e067b", reason: "the same bytes as 09072.png: the back of Hunting the Orcs is Savage Counter-attack, our own card 09072" },
  "10011.b.png": { sha256: "3b33e2822f0164a8c966691bd749804b391f6c9bfc9e64a87d59d5c050ae4cc9", reason: "the same bytes as 10012.png, which is taken as 10011: the back of Daybreak is Nightfall, our own card 10012" },
  "10175 (# Edit conflict 2027-01-01 5cduuiC #).png": { sha256: "d8084266bee1c1e5fd35bf77faffcd6080c169e978527a3aa2bf6341ff49e5c7", reason: "the same bytes as 10175.png" },
};

/**
 * Files that lie on their side in an upright picture, each with its SHA-256 and the degrees clockwise the preparation turns it by (`prepareOriginal`, pack-language.ts). The original is kept and
 * pinned as it came, with its own size and pixels.
 */
export const TURNED: Readonly<Record<string, { sha256: string; turn: 90 }>> = {
  "10034.png": { sha256: "7d6eccc782d898825419c63a0b84c9ef6accf502e03acc0f26c1dbe9e38ee92a", turn: 90 },
};

/** No card scan is this large; a larger entry of a zip is refused and not unpacked. */
export const SCAN_LIMIT = 64 * 1024 * 1024;

// The first bytes of a RAR archive, which nothing here unpacks.
const RAR = "Rar!";

const NAME = /^(\d{5,6})(\.?[bB])?\.(png|jpe?g|webp)$/i;

export type Delivered = { name: string; body: () => Uint8Array };
export type Refused = { file: string; reason: string };
export type HdRun = { kept: { row: HdFile; body: Uint8Array }[]; refused: Refused[]; leftOut: Refused[]; /** Files whose name `RENUMBERED`, `LEFT_OUT` or `TURNED` lists, with other bytes. */ listed: string[] };

/** The card and side a file stands for, by its name and, for a renumbered one, its SHA-256; or why it stands for none. */
export function hdNameOf(name: string, hash: string, cards: ReadonlyMap<string, Pick<Card, "back">>): { code: string; side: "A" | "B" } | { reason: string } {
  const match = NAME.exec(name);
  if (!match) return { reason: "the name is not <code>.png or <code>.B.png" };
  const moved = RENUMBERED[name];
  const code = moved?.[1] === hash ? moved[0] : (match[1] ?? "");
  const side = (moved?.[1] === hash ? moved[2] : undefined) ?? (match[2] ? "B" : "A");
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
      const turned = TURNED[file.name];
      if (left !== undefined || (listed !== undefined && listed[1] !== hash) || (turned !== undefined && turned.sha256 !== hash)) run.listed.push(file.name);
      const card = hdNameOf(file.name, hash, cards);
      if ("reason" in card) return out(card.reason);
      const image = await pictureOf(body);
      if ("reason" in image) return out(image.reason);
      results[index] = { row: { ...card, file: file.name, sha256: hash, size: body.byteLength, width: image.width, height: image.height, type: image.type, ...(turned?.sha256 === hash ? { turn: turned.turn } : {}) }, body };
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
  const archive = readFileSync(from);
  if (archive.subarray(0, RAR.length).toString("latin1") === RAR) throw new Error(`${from} is a RAR archive, which is not read here: unpack it and give --from the folder`);
  return zipEntries(archive, SCAN_LIMIT).flatMap((entry) => {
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
  if (read.listed.length > 0) log.warn(`${read.listed.join(", ")}: an earlier delivery's file of this name was moved, turned or left out. These bytes are others, so each file is taken by its name and needs a look`);
  if (read.kept.length === 0) throw new Error(`${run.from} holds no picture of a card`);
  const dir = hdCacheDir();
  mkdirSync(dir, { recursive: true });
  for (const { row, body } of read.kept) writeFileSync(path.join(dir, path.basename(languagePinPath("spanish-hd", row))), body);
  const check = checkLines(await checkAgainstSite(read.kept));
  for (const line of check.warn) log.warn(line);
  for (const line of check.info) log.info(line);
  const rows = mergeHdRows(readHdRows(), read.kept.map(({ row }) => row));
  log.info(`${read.kept.length} pictures kept (${bytes(read.kept.reduce((sum, { row }) => sum + row.size, 0))}); the source holds ${rows.length}`);
  return hdRecord(rows, run.previous);
}
