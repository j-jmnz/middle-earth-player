import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import Database from "better-sqlite3";

import { backPictureOf } from "../back-picture.ts";
import { REPRINTS } from "../product-defs.ts";
import { loadCards } from "../load-cards.ts";
import { RINGSDB_ORIGIN } from "../../../src/screens/images/policy.ts";
import type { Card } from "../../../src/catalog/card-facts.ts";
import { DATA_DIR, PDF_CACHE_DIR, PICTURE_CACHE_DIR, RAW_DIR } from "../paths.ts";
import { MEC108_CHANGED, MEC109_CHANGED, MEC112_CHANGED, MEC113_CHANGED, scanTargets, type ScanSide } from "../printed/scope.ts";
import { bytes, createLog, type Log } from "../../log.ts";
import { combinedPin, fetchBytes, sha256, type SourceFile, type SourceRecord } from "./fetch.ts";
import { driveFileUrl, JVZIJP_FOLDER, JVZIJP_SITE, isDriveRefusal, jvzijpFile, jvzijpPictures, listDriveTree, NotAnImageError, onDriveRefusal } from "./jvzijp.ts";
import { lettersOf } from "./names.ts";
import { isNightmareCard } from "../nightmare-defs.ts";
import { codesArg, extensionOf, mergePins, widthOf } from "./scans.ts";

export { lettersOf };

// The pictures the app bundles, every card's, so it needs no network (user decisions, 2026-10-29). The `scans` source stays
// what the printed-text ledger was read from; a picture is only shown. Each side of the scan scope, and side A of every other
// card with its side B where the card has a side B picture (pictureTargets), gets one, pinned by sha256, from the first of these
// that has it:
// - JvZijp's enhanced proxies on Google Drive, the user's first choice (jvzijp.ts), except for a page of FFG's PDFs;
// - FFG's print-and-play PDFs of the campaign, boon and burden cards, the only digital originals (InDesign, vector text over
//   300 ppi art), rendered at 600 DPI;
// - else the 600 DPI scan lotr.cardgame.tools hosts (u/LepcisMagna's, about 1480×2100), found through its card database;
// - else, for a card outside the scan scope, the RingsDB picture, then the Hall of Beorn or DragnCards one (fallbackUrls);
// - else none: a card of the scan scope keeps its scan.

export const CARDGAME_TOOLS_DB = "https://lotr.cardgame.tools/lotr_lcg.db";
export const CARDGAME_TOOLS_IMAGES = "https://images.cardgame.tools/lotr/";

export const CORE_CAMPAIGN_PDF = "https://cdn.svc.asmodee.net/production-fantasyflightgames/uploads/2026/09/core_set_campaign_cards.pdf";
const DARK_OF_MIRKWOOD_PDF = "https://cdn.svc.asmodee.net/production-fantasyflightgames/uploads/2026/09/dark_of_mirkwood_campaign_cards.pdf";
export const PDF_DPI = 600;

// The page of each card side in FFG's PDFs. Each card is a front page and a back page; a boon or burden printed in several
// copies takes its first. A campaign card's back is its side B. syncPictures checks each page names the card.
export const PDF_PAGES: readonly { code: string; side: ScanSide; pdf: string; page: number }[] = [
  ...[
    ["01129", 1, 2],
    ["01130", 3, 4],
    ["01131", 5, 6],
  ].flatMap(([code, a, b]) => [
    { code: String(code), side: "A" as const, pdf: CORE_CAMPAIGN_PDF, page: Number(a) },
    { code: String(code), side: "B" as const, pdf: CORE_CAMPAIGN_PDF, page: Number(b) },
  ]),
  ...[
    ["01132", 7],
    ["01133", 15],
    ["01134", 23],
    ["01135", 25],
    ["01136", 27],
    ["01137", 29],
    ["01138", 31],
  ].map(([code, page]) => ({ code: String(code), side: "A" as const, pdf: CORE_CAMPAIGN_PDF, page: Number(page) })),
  ...[
    ["41050", 1, 2],
    ["41051", 3, 4],
  ].flatMap(([code, a, b]) => [
    { code: String(code), side: "A" as const, pdf: DARK_OF_MIRKWOOD_PDF, page: Number(a) },
    { code: String(code), side: "B" as const, pdf: DARK_OF_MIRKWOOD_PDF, page: Number(b) },
  ]),
  ...[
    ["41044", 5],
    ["41045", 7],
    ["41046", 9],
    ["41047", 11],
    ["41048", 13],
    ["41049", 21],
    ["41041", 29],
    ["41042", 31],
    ["41043", 33],
  ].map(([code, page]) => ({ code: String(code), side: "A" as const, pdf: DARK_OF_MIRKWOOD_PDF, page: Number(page) })),
];

// cardgame.tools files a card by product and number; a printing names its RingsDB pack and number. A pack is the product of
// the same name, except these, which cardgame.tools names differently or RingsDB does not list. The saga boxes (MEC109, MEC112)
// may have no pictures of their own there: they reuse the twin packs' scans, so the cards whose MEC109 or MEC112
// wording differs keep their scan. Messenger of the King Allies is not on cardgame.tools.
const PRODUCT_OF_PACK: Readonly<Record<string, string>> = { OHaUH: "MEC16", OtD: "MEC24", ...Object.fromEntries(REPRINTS.map((reprint) => [reprint.pack, reprint.product])) };

// cardgame.tools files Mount Gundabad's seven Exploring Gundabad stage 2s under one number (135, fronts 135a to 135g) and their backs under the
// numbers 136 to 142; the printings number the stage 2s 135 and 137 to 142. A printing filed under another number names it here. The Wizard's Quest's
// three stage 2 cards are filed under number 2 (fronts 2a to 2c) and its three stage 3 cards under 6 (6a to 6c); the printings number them 3 to 5 and 7 to 9. The Woodland Realm's, The Mines of Moria's and Escape from Khazad-dûm's are filed the same way, their three stage 2 cards under 2 (2a to 2c) and their three stage 3 cards under 6 (6a to 6c).
const FILED_UNDER: Readonly<Record<string, string>> = {
  "MG 135": "135a", "MG 137": "135b", "MG 138": "135c", "MG 139": "135d", "MG 140": "135e", "MG 141": "135f", "MG 142": "135g",
  "TWQ 3": "2b", "TWQ 4": "2a", "TWQ 5": "2c", "TWQ 7": "6a", "TWQ 8": "6b", "TWQ 9": "6c",
  "TWR 3": "2a", "TWR 4": "2b", "TWR 5": "2c", "TWR 7": "6a", "TWR 8": "6b", "TWR 9": "6c",
  "TMoM 3": "2a", "TMoM 4": "2b", "TMoM 5": "2c", "TMoM 7": "6a", "TMoM 8": "6b", "TMoM 9": "6c",
  "EfKD 3": "2a", "EfKD 4": "2b", "EfKD 5": "2c", "EfKD 7": "6a", "EfKD 8": "6b", "EfKD 9": "6c",
  // Cards cardgame.tools numbers in another order than their printings: Mirage, Seek Shade and Were-worm (The Sands of Harad), Necromancer's Warg and
  // Dol Guldur Beastmaster (The Wizard's Quest), Lurking Malice and Dark and Dreadful (The Mines of Moria).
  "TSoH 22": "28", "TSoH 23": "22", "TSoH 28": "23",
  "TWQ 24": "25", "TWQ 25": "24",
  "TMoM 35": "38", "TMoM 38": "35",
};

export type Product = { code: string; name: string; type: string };

// A Nightmare deck carries the name of the pack it is for ("The Black Riders"); the pack is the product of the other type.
export function productsOfPacks(packs: readonly { code: string; name: string }[], products: readonly Product[]): Map<string, string> {
  const byName = new Map(products.filter((product) => product.type !== "Nightmare_Expansion").map((product) => [lettersOf(product.name), product.code]));
  const out = new Map<string, string>();
  for (const pack of packs) {
    const product = byName.get(lettersOf(pack.name));
    if (product) out.set(pack.code, product);
  }
  for (const [pack, product] of Object.entries(PRODUCT_OF_PACK)) out.set(pack, product);
  return out;
}

type CardgameToolsRow = { slug: string; front: string; back: string | null };

// A double-sided card is filed as `<Type>-<front title>-<back title>-<set>`; the card named by the second title is the back, a card of its own whose side A
// is the row's back image (Protect the Innocent's back is Arnor Ravaged, a separate objective).
function isBackTitle(row: CardgameToolsRow, name: string): boolean {
  const titles = row.slug.split("-").map((part) => lettersOf(part));
  return row.back != null && titles.length >= 4 && titles[2] === lettersOf(name) && titles[1] !== lettersOf(name);
}

// The image file of one side on cardgame.tools: the first printing whose product row's slug names the card.
export function cardgameToolsFile(
  rows: ReadonlyMap<string, CardgameToolsRow>,
  productOfPack: ReadonlyMap<string, string>,
  card: Pick<Card, "name" | "printings">,
  side: ScanSide,
): string | null {
  for (const printing of card.printings) {
    const product = productOfPack.get(printing.pack);
    const number = printing.number == null ? null : (FILED_UNDER[`${printing.pack} ${printing.number}`] ?? printing.number);
    const row = product && number != null ? rows.get(`${product} ${number}`) : undefined;
    if (!row || !lettersOf(row.slug).includes(lettersOf(card.name))) continue;
    if (isBackTitle(row, card.name)) return side === "A" ? row.back : null;
    return side === "A" ? row.front : row.back;
  }
  return null;
}

// A card outside the scan scope that cardgame.tools lacks: its RingsDB picture, then its Hall of Beorn or DragnCards one. Side B has
// only the side B picture the catalog names (back-picture.ts).
export function fallbackUrls(card: Pick<Card, "code" | "type" | "back" | "imagesrc" | "printings">, side: ScanSide): string[] {
  if (side === "B") {
    const back = backPictureOf(card, new Map());
    return back ? [back] : [];
  }
  const others = card.printings.flatMap((printing) => printing.imageUrls ?? []);
  return [...(card.imagesrc ? [`${RINGSDB_ORIGIN}${card.imagesrc}`] : []), ...others.filter((url) => !url.includes("dragncards")), ...others.filter((url) => url.includes("dragncards"))];
}

export type PictureTarget = { code: string; side: ScanSide; scoped: boolean };

// The sides this source pictures: each side of the scan scope, side A of every other card, and side B of any card with a side B picture
// (back-picture.ts: a two-sided contract such as A Perilous Voyage, a quest stage, a DragnCards back such as Hunting the Orcs' Savage
// Counter-attack) whose side B the scope does not read, so the card screen's Side B shows it (user report, issue #414). Such a side B takes
// the fallback sources too (fallbackUrls). `codes`, when not empty, keeps only those cards' sides.
export function pictureTargets(cards: ReadonlyMap<string, Card>, scoped: readonly { code: string; side: ScanSide }[], codes: readonly string[]): PictureTarget[] {
  const scopedKeys = new Set(scoped.map((target) => `${target.code}.${target.side}`));
  const others = [...cards.values()].flatMap((card) => [
    ...(scopedKeys.has(`${card.code}.A`) ? [] : [{ code: card.code, side: "A" as const, scoped: false }]),
    ...(!scopedKeys.has(`${card.code}.B`) && backPictureOf(card, new Map()) ? [{ code: card.code, side: "B" as const, scoped: false }] : []),
  ]);
  const all = [...scoped.map((target) => ({ code: target.code, side: target.side, scoped: true })), ...others];
  const wanted = new Set(codes);
  return wanted.size > 0 ? all.filter((target) => wanted.has(target.code)) : all;
}

export function cardgameTools(file: string): { rows: Map<string, CardgameToolsRow>; products: Product[] } {
  const database = new Database(file, { readonly: true });
  try {
    const products = database.prepare("select Code as code, Name as name, Type as type from products").all() as Product[];
    const rows = database.prepare("select ProductCode, Number, CardSlug, FrontImageUrl, BackImageUrl from productCards").all() as {
      ProductCode: string;
      Number: string;
      CardSlug: string;
      FrontImageUrl: string;
      BackImageUrl: string | null;
    }[];
    // A front lettered after its number (MEC70-135b-front-...) is also filed under that lettered number.
    const lettered = (row: (typeof rows)[number]) => /^[^-]+-(\d+[a-z])-front-/.exec(row.FrontImageUrl)?.[1] ?? row.Number;
    const entries = rows.flatMap((row) => {
      const value = { slug: row.CardSlug, front: row.FrontImageUrl, back: row.BackImageUrl };
      const letter = lettered(row);
      return letter === row.Number ? [[`${row.ProductCode} ${row.Number}`, value] as const] : [[`${row.ProductCode} ${row.Number}`, value] as const, [`${row.ProductCode} ${letter}`, value] as const];
    });
    return { rows: new Map(entries), products };
  } finally {
    database.close();
  }
}

/** One page of a PDF as a JPEG at PDF_DPI, through poppler's pdftoppm (the rules extraction already needs poppler). */
export function renderPdfPage(pdfFile: string, page: number): Uint8Array {
  const dir = mkdtempSync(path.join(tmpdir(), "pdf-page-"));
  try {
    const prefix = path.join(dir, "page");
    execFileSync("pdftoppm", ["-r", String(PDF_DPI), "-f", String(page), "-l", String(page), "-singlefile", "-jpeg", "-jpegopt", "quality=92", pdfFile, prefix]);
    return new Uint8Array(readFileSync(`${prefix}.jpg`));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function pageText(pdfFile: string, page: number): string {
  return execFileSync("pdftotext", ["-f", String(page), "-l", String(page), pdfFile, "-"], { encoding: "utf8" });
}

export const pdfPath = (url: string): string => `pdf/${path.basename(new URL(url).pathname)}`;
export const pdfPageUrl = (url: string, page: number): string => `${url}#page=${page}`;

async function fetchInto(url: string, file: string, log: Log): Promise<SourceFile & { file: string }> {
  const body = await fetchBytes(url, 300_000, log);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, body);
  return { path: "", url, sha256: sha256(body), bytes: body.byteLength, file };
}

const SYNC_CONCURRENCY = 8;

// The pictures data/sources.json pins now, by `<code>.<side>`: a card with a pin takes no lower source when Drive refuses it. A missing
// sources.json is no pin; any other read or parse failure stops the sync, since an empty map would let a refusal downgrade a card.
function pinnedPictures(): Map<string, SourceFile> {
  const pinned = new Map<string, SourceFile>();
  let text: string;
  try {
    text = readFileSync(path.join(DATA_DIR, "sources.json"), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return pinned;
    throw error;
  }
  const sources = (JSON.parse(text) as { sources: Record<string, SourceRecord> }).sources;
  for (const file of sources.pictures?.files ?? []) {
    const key = /^pictures\/([^/]+)\.(?:jpg|png)$/.exec(file.path)?.[1];
    if (key) pinned.set(key, file);
  }
  return pinned;
}

export async function syncPictures(log: Log = createLog("pictures")): Promise<SourceRecord> {
  mkdirSync(PICTURE_CACHE_DIR, { recursive: true });
  const files: SourceFile[] = [];
  const db = await fetchInto(CARDGAME_TOOLS_DB, path.join(PICTURE_CACHE_DIR, "lotr_lcg.db"), log);
  files.push({ path: "pictures/lotr_lcg.db", url: db.url, sha256: db.sha256, bytes: db.bytes });
  const { rows, products } = cardgameTools(db.file);
  const packs = JSON.parse(readFileSync(path.join(RAW_DIR, "ringsdb", "packs.json"), "utf8")) as { code: string; name: string }[];
  const productOfPack = productsOfPacks(packs, products);
  log.info(`cardgame.tools lists ${rows.size} printed cards`);
  const drive = await listDriveTree(JVZIJP_FOLDER, log);
  const listing = `${JSON.stringify(drive, null, 1)}\n`;
  writeFileSync(path.join(PICTURE_CACHE_DIR, "jvzijp.json"), listing);
  // The folder's page as the URL marks the pin as a listing (isDriveListing).
  files.push({ path: "pictures/jvzijp.json", url: JVZIJP_SITE, sha256: sha256(listing), bytes: Buffer.byteLength(listing) });
  const jvzijp = jvzijpPictures(drive, packs);
  log.info(`JvZijp's Drive holds ${drive.length} files, ${jvzijp.length} of them card pictures`);
  const pdfs = new Map<string, string>();
  for (const url of new Set(PDF_PAGES.map((entry) => entry.pdf))) {
    const pdf = await fetchInto(url, path.join(PDF_CACHE_DIR, path.basename(new URL(url).pathname)), log);
    files.push({ path: pdfPath(url), url, sha256: pdf.sha256, bytes: pdf.bytes });
    pdfs.set(url, pdf.file);
  }
  // The Nightmare decks' pictures are the `nightmare` source's (sources/nightmare.ts).
  const all = loadCards();
  const cards = new Map(all.filter((card) => !isNightmareCard(card)).map((card) => [card.code, card]));
  // The scan scope holds the Nightmare cards too; their pictures are the `nightmare` source's, so this source skips them.
  const nightmare = new Set(all.filter(isNightmareCard).map((card) => card.code));
  // `--codes <code,...>` fetches only those cards' sides and keeps every other pin (as `data sync scans --codes` does), so a fix to a few
  // cards does not download every picture again.
  const codes = codesArg(process.argv.slice(2));
  const targets = pictureTargets(cards, scanTargets().filter((target) => !nightmare.has(target.code)), codes);
  const tick = log.progress(targets.length, "picture");
  const kept: string[] = [];
  const from = { jvzijp: 0, pdf: 0, cardgameTools: 0, other: 0 };
  const previous = pinnedPictures();
  const refused: string[] = [];
  const one = async (target: (typeof targets)[number]) => {
    const key = `${target.code}.${target.side}`;
    const card = cards.get(target.code);
    if (!card) throw new Error(`${key} is not in data/cards`);
    const page = PDF_PAGES.find((entry) => entry.code === target.code && entry.side === target.side);
    // Each source in order of preference, as a fetch or a render. The cards MEC108, MEC109, MEC112 and MEC113 reword have no picture of that printing.
    const sources: { from: keyof typeof from; url: string; load: () => Promise<Uint8Array> }[] = [];
    if (!MEC108_CHANGED.includes(target.code) && !MEC109_CHANGED.includes(target.code) && !MEC112_CHANGED.includes(target.code) && !MEC113_CHANGED.includes(target.code)) {
      const drivePicture = jvzijpFile(jvzijp, card, target.side, page ? (page.pdf === CORE_CAMPAIGN_PDF ? page.page : -1) : null);
      if (drivePicture) {
        const url = driveFileUrl(drivePicture.id);
        sources.push({ from: "jvzijp", url, load: () => fetchBytes(url, 120_000, log) });
      }
      if (page) {
        const pdfFile = pdfs.get(page.pdf) ?? "";
        sources.push({
          from: "pdf",
          url: pdfPageUrl(page.pdf, page.page),
          load: () => {
            const text = lettersOf(pageText(pdfFile, page.page));
            const expected = target.side === "A" ? lettersOf(card.name) : "resolution";
            if (!text.includes(expected)) throw new Error(`page ${page.page} of ${page.pdf} does not name "${target.side === "A" ? card.name : "Resolution"}"`);
            return Promise.resolve(renderPdfPage(pdfFile, page.page));
          },
        });
      }
      const file = cardgameToolsFile(rows, productOfPack, card, target.side);
      if (file) sources.push({ from: "cardgameTools", url: `${CARDGAME_TOOLS_IMAGES}${file}`, load: () => fetchBytes(`${CARDGAME_TOOLS_IMAGES}${file}`, 120_000, log) });
      if (!target.scoped) for (const url of fallbackUrls(card, target.side)) sources.push({ from: "other", url, load: () => fetchBytes(url, 120_000, log) });
      // A page of FFG's PDFs comes before JvZijp's copy of it, a smaller render of the same page (816×1110 against 1477×2097;
      // user decision, 2026-10-29). JvZijp's stays next in line.
      if (page) sources.sort((left, right) => Number(right.from === "pdf") - Number(left.from === "pdf"));
    }
    for (const source of sources) {
      try {
        const body = await source.load();
        // Drive answers a quota or sign-in page as HTML: that is not a picture.
        if (extensionOf(body) === null) throw new NotAnImageError("not a JPEG or PNG");
        const extension = extensionOf(body) ?? "jpg";
        writeFileSync(path.join(PICTURE_CACHE_DIR, `${key}.${extension}`), body);
        files.push({ path: `pictures/${key}.${extension}`, url: source.url, sha256: sha256(body), bytes: body.byteLength });
        from[source.from] += 1;
        tick(`${key} ${widthOf(body)} px, ${bytes(body.byteLength)}`);
        return;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        // A refused Drive download of a pinned card ends the sync (below) and takes no lower source, so the pin is not downgraded.
        if (source.from === "jvzijp" && isDriveRefusal(error) && onDriveRefusal(previous.get(key)) === "refuse") {
          refused.push(key);
          log.warn(`${key}: Drive refused ${source.url} (${message}); not trying a lower source for a pinned picture`);
          tick(`${key} refused`);
          return;
        }
        log.warn(`${key}: ${source.url}: ${message}; trying the next source`);
      }
    }
    kept.push(key);
    tick(`${key} ${target.scoped ? "keeps its scan" : "has no picture"}`);
  };
  let next = 0;
  await Promise.all(
    Array.from({ length: SYNC_CONCURRENCY }, async () => {
      while (next < targets.length) {
        const target = targets[next++];
        if (target) await one(target);
      }
    }),
  );
  log.info(`pictures from JvZijp ${from.jvzijp}, FFG's PDFs ${from.pdf}, cardgame.tools ${from.cardgameTools}, RingsDB or Hall of Beorn ${from.other}`);
  if (kept.length > 0) log.info(`${kept.length} side${kept.length === 1 ? "" : "s"} have no picture (a scanned one keeps its scan): ${kept.sort().join(", ")}`);
  if (refused.length > 0) {
    throw new Error(`Google Drive refused ${refused.length} picture download${refused.length === 1 ? "" : "s"} (its quota page, not an image), so the sync wrote no pins: run pnpm data sync pictures again after the quota resets (about a day)`);
  }
  // With `--codes`, the other cards keep their pins; a side fetched again drops its old pin, whatever its extension was.
  const fetched = new Set(targets.map((target) => `${target.code}.${target.side}`));
  const pins = codes.length > 0 ? mergePins([...previous].filter(([key]) => !fetched.has(key)).map(([, file]) => file), files) : files.sort((left, right) => left.path.localeCompare(right.path));
  return { id: "pictures", site: JVZIJP_SITE, pin: { kind: "sha256", value: combinedPin(pins) }, fetchedAt: new Date().toISOString(), files: pins };
}
