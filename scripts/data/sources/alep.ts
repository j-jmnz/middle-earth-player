import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { bytes, createLog, type Log } from "../../log.ts";
import { DATA_DIR, PDF_CACHE_DIR, PICTURE_CACHE_DIR } from "../paths.ts";
import { combinedPin, fetchBytesRetrying, fetchText, sha256, writeRaw, type SourceFile, type SourceRecord } from "./fetch.ts";
import { driveFileUrl, listDriveTree, type DriveFile } from "./jvzijp.ts";
import { extensionOf } from "./scans.ts";

// A Long-extended Party's own files (docs/brief.md, Data sources, Fan-made content; the licence is in src/catalog/publishers.ts). Three places, all on the
// publisher's Printing Guides and Downloads page and its errata page:
//   - "Individual Images [300 dpi]", a Google Drive folder with one folder for each set and language, `ALeP - <Set>.<Language>`. A file is
//     `<number>-<Name>[ <copies>]----<uuid>[-2].png`: the uuid is the card's id (DragnCards' `databaseId`, RingsDB's `octgnid`, `Card.printings[].octgnGuid`),
//     and a `-2` before the extension is side B. This source reads the `.English` folders, and `alep-spanish` the `.Spanish` ones (alep-spanish.ts).
//   - "Card-size Rules PDFs", the same folders with one `Rules.ALeP - <Set>.<Language>.pdf` each.
//   - the Errata & FAQ page, an HTML page, snapshotted under data/raw. Its spans are built from it later; this adapter only pins it.
// The pictures are pinned like the `nightmare` source's, by sha256 under their own source id, and cached in .cache/pictures: `pictures/<uuid>.<side>.png`.
// A card's code does not exist until its set is built, so the pin is keyed by the uuid; a ledger entry names its scan by url and sha256 (printed/ledger.ts,
// verifyScans), and `pnpm data ledger-seed` finds a card's pin through the card's octgnGuid (printed/fan-made-pins.ts). No build bundles these pictures
// (scripts/build/pack-scans.ts reads fixed sources): a fan-made picture is downloaded by the player (docs/brief.md, Fan-made content).
// The version of a set is the date of the Drive listing (`listedAt` in raw/alep/pictures.json) with each picture's sha256 pin.
export const ALEP_PICTURES_FOLDER = "1KJDVPf7qD9WWIcVun6VrkHgCUOIwg-tw";
export const ALEP_RULES_FOLDER = "1tq1OTIBQXDld-KAtRiOA0O_LaTUCcVIp";
export const ALEP_SITE = "https://alongextendedparty.com/printing-guides-and-downloads/";
export const ALEP_ERRATA_URL = "https://alongextendedparty.com/alep-errata-faq/";

export const ALEP_LANGUAGE = "English";

const PICTURE = /^(.+?)----([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(-2)?\.(png|jpe?g)$/i;
const SET_FOLDER = /^ALeP - (.+)\.([A-Za-z]+)$/;

/** The set a top-level folder `ALeP - <Set>.<Language>` holds, in the language `language`; null for any other folder. */
export function setOfFolder(folder: string, language: string = ALEP_LANGUAGE): string | null {
  const match = SET_FOLDER.exec(folder);
  return match && match[2] === language ? (match[1] ?? null) : null;
}

export type AlepPicture = { set: string; number: string; name: string; uuid: string; side: "A" | "B"; file: DriveFile };

/**
 * The pictures of one language's folders: a file straight under `ALeP - <Set>.<Language>`. A file elsewhere (the other languages, the one stray nested folder
 * of another language) is left out; a file in such a folder that is not named `<name>----<uuid>[-2].png` is reported in `unmatched`, not dropped.
 */
export function languagePictures(listing: readonly DriveFile[], language: string): { pictures: AlepPicture[]; unmatched: string[] } {
  const pictures: AlepPicture[] = [];
  const unmatched: string[] = [];
  for (const file of listing) {
    const parts = file.path.split("/");
    const set = setOfFolder(parts[0] ?? "", language);
    if (set === null || parts.length !== 2) continue;
    const match = PICTURE.exec(parts[1] ?? "");
    if (!match) {
      unmatched.push(file.path);
      continue;
    }
    const [number = "", ...name] = (match[1] ?? "").split("-");
    pictures.push({ set, number, name: name.join("-"), uuid: (match[2] ?? "").toLowerCase(), side: match[3] ? "B" : "A", file });
  }
  const seen = new Map<string, string>();
  for (const picture of pictures) {
    const key = alepKey(picture);
    const other = seen.get(key);
    if (other !== undefined) throw new Error(`Two ${language} files hold ${key}: ${other} and ${picture.file.path}`);
    seen.set(key, picture.file.path);
  }
  return { pictures: pictures.sort((left, right) => left.file.path.localeCompare(right.file.path)), unmatched };
}

/** The pictures of the English folders. */
export const englishPictures = (listing: readonly DriveFile[]): { pictures: AlepPicture[]; unmatched: string[] } => languagePictures(listing, ALEP_LANGUAGE);

/** The pin key of a picture: its card's uuid and side, `c2411ac7-....A`. */
export const alepKey = (picture: Pick<AlepPicture, "uuid" | "side">): string => `${picture.uuid}.${picture.side}`;

export type AlepRules = { set: string; doc: string; file: string; drive: DriveFile };

/** The slug a set's name makes in a file name and a document id: `The Shire s Reckoning` is `the-shire-s-reckoning`. */
export const slugOfSet = (set: string): string => set.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** The rules PDF of each English set folder: `Rules.ALeP - <Set>.English.pdf`. Its document id is `alep-<slug>` and its cache file `alep-<slug>.pdf`. */
export function englishRules(listing: readonly DriveFile[]): AlepRules[] {
  const out: AlepRules[] = [];
  for (const drive of listing) {
    const parts = drive.path.split("/");
    const set = setOfFolder(parts[0] ?? "");
    if (set === null || parts.length !== 2 || parts[1] !== `Rules.ALeP - ${set}.${ALEP_LANGUAGE}.pdf`) continue;
    const doc = `alep-${slugOfSet(set)}`;
    out.push({ set, doc, file: `${doc}.pdf`, drive });
  }
  const docs = new Set(out.map((rules) => rules.doc));
  if (docs.size !== out.length) throw new Error("Two English rules PDFs make the same document id");
  return out.sort((left, right) => left.doc.localeCompare(right.doc));
}

const SYNC_CONCURRENCY = 6;

/**
 * The earlier pin of `picture` that a sync may reuse, or undefined. The pin must be the one this listing gives the file now: the same URL and the path
 * `pictures/<uuid>.<side>.<ext>`, so a Drive file that moved to another card or side is fetched again. The Drive folder view lists a file's name and id only (no
 * checksum, size or modified time, and no other API is used), so a file replaced in place under the same id is not seen until its cached picture is deleted; the
 * sha256 check on the cached file guards the cache against damage, not the listing against a change.
 */
export function reusablePin(kept: SourceFile | undefined, picture: Pick<AlepPicture, "uuid" | "side">): SourceFile | undefined {
  return kept !== undefined && [`pictures/${alepKey(picture)}.png`, `pictures/${alepKey(picture)}.jpg`].includes(kept.path) ? kept : undefined;
}

/** The pins of the record in data/sources.json (empty on a first sync), so a picture whose cached file is still at its pin is not fetched again. */
function previousPins(file: string = path.join(DATA_DIR, "sources.json")): Map<string, SourceFile> {
  if (!existsSync(file)) return new Map();
  const sources = (JSON.parse(readFileSync(file, "utf8")) as { sources: Record<string, SourceRecord | undefined> }).sources;
  return new Map((sources.alep?.files ?? []).map((pin) => [pin.url, pin]));
}

/** Runs `job` over `items`, `SYNC_CONCURRENCY` at a time. */
async function eachAtOnce<T>(items: readonly T[], job: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  await Promise.all(
    Array.from({ length: SYNC_CONCURRENCY }, async () => {
      while (next < items.length) {
        const item = items[next++];
        if (item !== undefined) await job(item);
      }
    }),
  );
}

const sorted = <T>(items: readonly T[], key: (item: T) => string): T[] => [...items].sort((left, right) => key(left).localeCompare(key(right)));

export async function syncAlep(log: Log = createLog("alep")): Promise<SourceRecord> {
  const now = new Date().toISOString();
  const listedAt = now.slice(0, 10);
  const previous = previousPins();
  const files: SourceFile[] = [];

  const listing = await listDriveTree(ALEP_PICTURES_FOLDER, log);
  const { pictures, unmatched } = englishPictures(listing);
  if (unmatched.length > 0) throw new Error(`${unmatched.length} files of an English folder are not named <name>----<uuid>.png: ${unmatched.slice(0, 5).join(", ")}`);
  if (pictures.length === 0) throw new Error(`The Drive folder ${ALEP_PICTURES_FOLDER} holds no English picture: ${listing.length} files in all`);
  log.info(`the pictures folder holds ${listing.length} files, ${pictures.length} of them English, in ${new Set(pictures.map((picture) => picture.set)).size} sets`);
  const english = pictures.map((picture) => picture.file);
  files.push(writeRaw("alep/pictures.json", ALEP_SITE, `${JSON.stringify({ folder: ALEP_PICTURES_FOLDER, listedAt, language: ALEP_LANGUAGE, listed: listing.length, files: english }, null, 1)}\n`));

  const rulesListing = await listDriveTree(ALEP_RULES_FOLDER, log);
  const rules = englishRules(rulesListing);
  if (rules.length === 0) throw new Error(`The Drive folder ${ALEP_RULES_FOLDER} holds no English rules PDF: ${rulesListing.length} files in all`);
  files.push(writeRaw("alep/rules.json", ALEP_SITE, `${JSON.stringify({ folder: ALEP_RULES_FOLDER, listedAt, language: ALEP_LANGUAGE, listed: rulesListing.length, files: rules.map((item) => item.drive) }, null, 1)}\n`));

  files.push(writeRaw("alep/errata-faq.html", ALEP_ERRATA_URL, await fetchText(ALEP_ERRATA_URL, 60_000, log)));

  mkdirSync(PICTURE_CACHE_DIR, { recursive: true });
  const pinnedPictures: SourceFile[] = [];
  const tick = log.progress(pictures.length, "picture");
  await eachAtOnce(pictures, async (picture) => {
    const url = driveFileUrl(picture.file.id);
    const kept = reusablePin(previous.get(url), picture);
    const cached = kept ? path.join(PICTURE_CACHE_DIR, path.basename(kept.path)) : null;
    if (kept && cached && existsSync(cached) && sha256(readFileSync(cached)) === kept.sha256) {
      pinnedPictures.push(kept);
      tick(`${alepKey(picture)} cached`);
      return;
    }
    const body = await fetchBytesRetrying(url, 300_000, log);
    // Drive answers a quota or sign-in page as HTML: that is not a picture.
    const extension = extensionOf(body);
    if (extension === null) throw new Error(`${alepKey(picture)}: ${url} (${picture.file.path}) is not a JPEG or PNG`);
    writeFileSync(path.join(PICTURE_CACHE_DIR, `${alepKey(picture)}.${extension}`), body);
    pinnedPictures.push({ path: `pictures/${alepKey(picture)}.${extension}`, url, sha256: sha256(body), bytes: body.byteLength });
    tick(`${alepKey(picture)} ${bytes(body.byteLength)}`);
  });
  files.push(...pinnedPictures);

  mkdirSync(PDF_CACHE_DIR, { recursive: true });
  for (const item of rules) {
    const url = driveFileUrl(item.drive.id);
    const body = await fetchBytesRetrying(url, 300_000, log);
    const head = new TextDecoder().decode(body.slice(0, 5));
    if (head !== "%PDF-") throw new Error(`${url} (${item.drive.path}) is not a PDF (starts ${JSON.stringify(head)}, ${bytes(body.length)})`);
    writeFileSync(path.join(PDF_CACHE_DIR, item.file), body);
    files.push({ path: `pdf/${item.file}`, url, sha256: sha256(body), bytes: body.length });
    log.info(`${item.doc}: ${bytes(body.length)}`);
  }

  const all = sorted(files, (file) => file.path);
  return { id: "alep", site: ALEP_SITE, pin: { kind: "sha256", value: combinedPin(all) }, fetchedAt: now, files: all };
}
