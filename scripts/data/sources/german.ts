import type { Card } from "../../../src/catalog/card-facts.ts";
import { bytes, createLog, type Log } from "../../log.ts";
import { loadCards } from "../load-cards.ts";
import type { SourceRecord } from "./fetch.ts";
import { eachAtOnce, keepOriginals, languageRecord, languageRow, NotAnImageError, politeGet, type LanguageFile } from "./language-pictures.ts";

// The German card pictures of the HdR-LCG Wiki on Fandom (docs/architecture.md, Language pictures on every platform; plan docs/plans/spanish-german-pictures.md). The web pages answer an
// automated request with a Cloudflare check, so the adapter reads the MediaWiki API (`/de/api.php`): the members of Kategorie:Spielerkarte and Kategorie:Begegnungskarte, each page's
// `Infobox_Karte` (the German product in `enthalten_in`, the number in `karten-nummer`, the German file in `image1`) and each file's address (`imageinfo`). The product is mapped to our
// pack by GERMAN_PACKS and the number to a card by its printing; a page the adapter cannot place is listed in the summary, never guessed. A file named `.jpg` is often WebP, so the
// type is read from the bytes. Fan-made (ALeP) cards are out of scope. Run only when named (`pnpm data sync german`).
export const GERMAN_SITE = "https://hdr-lcg.fandom.com/de/";
export const GERMAN_API = "https://hdr-lcg.fandom.com/de/api.php";
export const GERMAN_CATEGORIES = ["Spielerkarte", "Begegnungskarte"] as const;
const BATCH = 50;
const CONCURRENCY = 3;

// The German product names on the wiki's card pages and the RingsDB pack of each (data/raw/ringsdb/packs.json). `Grundspiel (Neuauflage)` is the Revised Core Set, whose cards share the
// Core Set's codes. A name that is not here (the ALeP "Nachfahren von Eorl", a page that names two products) is listed as unmapped.
export const GERMAN_PACKS: Readonly<Record<string, string>> = {
  Grundspiel: "Core",
  "Grundspiel (Neuauflage)": "RevCore",
  "Auf der Jagd nach Gollum": "HfG",
  "Der Kampf am Carrock": "CatC",
  "Die Reise nach Rhosgobel": "JtR",
  "Die Hügel von Emyn Muil": "HoEM",
  "Die Totensümpfe": "TDM",
  "Die Rückkehr zum Düsterwald": "RtM",
  "Khazad-dûm": "KD",
  "Der Rothornpass": "TRG",
  "Der Weg nach Bruchtal": "RtR",
  "Der Wächter im Wasser": "WitW",
  "Die lange Dunkelheit": "TLD",
  "Die Grundfesten der Welt": "FoS",
  "Schatten und Flamme": "SaF",
  "Über den Berg und unter den Berg": "OHaUH",
  "Die Erben von Númenor": "HoN",
  "Auf der Türschwelle": "OtD",
  "Die Schwarzen Reiter": "TBR",
  "Wenn die Straße dunkel wird": "TRD",
  "Die Grauen Anfurten": "TGH",
  "Flucht der Sturmrufer": "FotS",
  "Das Ding in den Tiefen": "TitD",
  "Tempel der Vergangenen": "TotD",
  "Die versunkenen Ruinen": "DR",
  "Sturm auf Cobas Hafen": "SoCH",
  "Die Stadt der Korsaren": "CoC",
};

// The German card type of `karten-art` and the English types it may be (a type absent here is not checked).
const TYPES: Readonly<Record<string, readonly string[]>> = {
  Held: ["hero"],
  Verbündeter: ["ally"],
  Verstärkung: ["attachment", "treasure"],
  Ereignis: ["event"],
  Verrat: ["treachery"],
  Ort: ["location", "cave", "region"],
  Gegner: ["enemy", "ship-enemy"],
  Ziel: ["objective", "player-objective", "ship-objective"],
  "Spieler-Nebenabenteuer": ["player-side-quest"],
};

export type Infobox = { fields: Map<string, string> };

/** The `Infobox_Karte` template of a page's wikitext (balanced braces), as its named fields; null when the page has none. */
export function parseInfobox(wikitext: string): Infobox | null {
  const start = wikitext.search(/\{\{\s*Infobox[_ ]Karte/i);
  if (start < 0) return null;
  let depth = 0;
  let end = -1;
  for (let at = start; at < wikitext.length - 1; at += 1) {
    const pair = wikitext.slice(at, at + 2);
    if (pair === "{{") {
      depth += 1;
      at += 1;
    } else if (pair === "}}") {
      depth -= 1;
      at += 1;
      if (depth === 0) {
        end = at - 1;
        break;
      }
    }
  }
  if (end < 0) return null;
  const body = wikitext.slice(start + 2, end);
  const fields = new Map<string, string>();
  // A field starts with `|key=` (lower-case letters, digits, `-`, `_`, German letters); `|Deutsche Karte` and a gallery's `file|label` are inside a value and are not keys.
  const key = /\|\s*([a-zäöüß0-9_-]+)\s*=/g;
  const marks = [...body.matchAll(key)];
  marks.forEach((mark, index) => {
    const next = marks[index + 1]?.index ?? body.length;
    fields.set(mark[1] ?? "", body.slice((mark.index ?? 0) + mark[0].length, next).trim());
  });
  return { fields };
}

const link = (value: string): string => value.replace(/\[\[(?::?[^\]|]*\|)?([^\]]*)\]\]/g, "$1").trim();

/** The German file of the `image1` field: the gallery line labelled "Deutsche Karte", the tabber entry of that name, or a lone file name; null for a page whose only picture is the English card. */
export function germanFile(image1: string | undefined): string | null {
  const name = bareName(germanFileRaw(image1));
  return name === null || name === "" ? null : name;
}

const bareName = (value: string | null): string | null => (value === null ? null : value.replace(/^(?:Datei|File):\s*/i, "").trim());

function germanFileRaw(image1: string | undefined): string | null {
  if (!image1) return null;
  const gallery = /^\s*([^|\n<>]+?\.(?:jpe?g|png|webp))\s*\|\s*Deutsche Karte\s*$/im.exec(image1);
  if (gallery?.[1]) return gallery[1].trim();
  const tabber = /Deutsche Karte\s*=\s*\[\[(?:Datei|File):([^|\]]+)/i.exec(image1);
  if (tabber?.[1]) return tabber[1].trim();
  if (/[<\n]|Englische/.test(image1)) return null;
  const lone = image1.replace(/^\[\[/, "").replace(/^(?:Datei|File):\s*/i, "").replace(/\]\]$/, "").replace(/\|.*$/, "").trim();
  return /\.(?:jpe?g|png|webp)$/i.test(lone) && !/(?:^|[-_ ])(?:card|english|englisch)\b/i.test(lone) ? lone : null;
}

/** The pack and printing number a page names; the product is one of GERMAN_PACKS or null (a page naming two products, or one the table lacks). */
export function pageProduct(infobox: Infobox): { product: string; pack: string | null; number: number | null } {
  const product = link((infobox.fields.get("enthalten_in") ?? "").split("\n")[0] ?? "");
  const raw = ((infobox.fields.get("karten-nummer") ?? "").split("\n")[0] ?? "").trim();
  const number = /^\*?(\d+)(?:\s*\([^)]*\))?$/.exec(raw)?.[1];
  return { product, pack: GERMAN_PACKS[product] ?? null, number: number === undefined ? null : Number(number) };
}

export type Page = { title: string; category: string; text: string };
export type PageFile = { title: string; code: string; pack: string; file: string };
export type GermanPlan = { files: PageFile[]; unmapped: { title: string; why: string }[]; typeMismatch: { title: string; code: string; german: string; ours: string }[]; codeMismatch: { title: string; code: string; linked: string }[]; superseded: { title: string; code: string }[]; notCardPages: string[] };

/** Places each page on a card: the pack from the product, the card from the printing (pack, number), the file from image1. A card on two pages (the Core Set and its Revised printing) keeps the Core Set page (a Revised page's number is the wiki's and a few are wrong); a page listed in both categories counts once. */
export function planGerman(pages: readonly Page[], cards: readonly Pick<Card, "code" | "type" | "origin" | "printings">[]): GermanPlan {
  const byPrinting = new Map<string, Pick<Card, "code" | "type">>();
  for (const card of cards) if (card.origin === undefined) for (const printing of card.printings) byPrinting.set(`${printing.pack} ${printing.number}`, card);
  const plan: GermanPlan = { files: [], unmapped: [], typeMismatch: [], codeMismatch: [], superseded: [], notCardPages: [] };
  const held = new Map<string, PageFile>();
  const conflicted = new Set<string>();
  // A page in both categories is listed twice.
  for (const page of [...new Map(pages.map((item) => [item.title, item])).values()].sort((a, b) => a.title.localeCompare(b.title))) {
    const infobox = parseInfobox(page.text);
    if (!infobox) {
      plan.notCardPages.push(page.title);
      continue;
    }
    const where = pageProduct(infobox);
    const file = germanFile(infobox.fields.get("image1"));
    if (where.pack === null) {
      plan.unmapped.push({ title: page.title, why: where.product === "" ? "no product" : `product ${JSON.stringify(where.product)} is not in the pack table` });
      continue;
    }
    if (where.number === null) {
      plan.unmapped.push({ title: page.title, why: `number ${JSON.stringify(infobox.fields.get("karten-nummer") ?? "")} is no single number` });
      continue;
    }
    // The Core Set's encounter cards are listed under the Revised Core Set's printings in data/cards, with the same numbers.
    const card = byPrinting.get(`${where.pack} ${where.number}`) ?? (where.pack === "Core" ? byPrinting.get(`RevCore ${where.number}`) : undefined);
    if (!card) {
      plan.unmapped.push({ title: page.title, why: `${where.pack} ${where.number} is no card` });
      continue;
    }
    const german = link(infobox.fields.get("karten-art") ?? "");
    const allowed = TYPES[german];
    if (allowed && !allowed.includes(card.type)) {
      plan.typeMismatch.push({ title: page.title, code: card.code, german, ours: card.type });
      continue;
    }
    // Many pages link the card on RingsDB: a link to another code means the wiki's number is wrong, and the page is dropped.
    const linked = /ringsdb\.com\/card\/(\d+)/.exec(page.text)?.[1];
    if (linked !== undefined && linked !== card.code) {
      plan.codeMismatch.push({ title: page.title, code: card.code, linked });
      continue;
    }
    if (file === null) {
      plan.unmapped.push({ title: page.title, why: "no German file" });
      continue;
    }
    const entry = { title: page.title, code: card.code, pack: where.pack, file };
    if (conflicted.has(card.code)) {
      plan.unmapped.push({ title: page.title, why: `${card.code} is claimed by more than one page` });
      continue;
    }
    const earlier = held.get(card.code);
    if (earlier === undefined) held.set(card.code, entry);
    else if (entry.pack === "RevCore" && earlier.pack !== "RevCore") plan.superseded.push({ title: entry.title, code: card.code });
    else if (earlier.pack === "RevCore" && entry.pack !== "RevCore") {
      plan.superseded.push({ title: earlier.title, code: card.code });
      held.set(card.code, entry);
    } else {
      // Two pages claim one card (a wrong number on the wiki): neither is guessed.
      held.delete(card.code);
      conflicted.add(card.code);
      plan.unmapped.push({ title: earlier.title, why: `${entry.title} claims ${card.code} too` }, { title: entry.title, why: `${earlier.title} claims ${card.code} too` });
    }
  }
  plan.files = [...held.values()].sort((a, b) => a.code.localeCompare(b.code));
  return plan;
}

type ApiPage = { title: string; missing?: boolean; revisions?: { slots: { main: { content: string } } }[]; imageinfo?: { url: string }[] };
type ApiResponse = { query?: { pages?: ApiPage[]; normalized?: { from: string; to: string }[]; categorymembers?: { title: string }[] }; continue?: Record<string, string> };

/** The MediaWiki API's JSON for a query (format version 2). */
async function api(params: Record<string, string>, log: Log, get: typeof politeGet): Promise<ApiResponse> {
  const url = `${GERMAN_API}?${new URLSearchParams({ format: "json", formatversion: "2", ...params }).toString()}`;
  const { status, body } = await get(url, log);
  if (status !== 200) throw new Error(`GET ${url} answered ${status}`);
  return JSON.parse(new TextDecoder().decode(body)) as ApiResponse;
}

export async function listPages(category: string, log: Log, get: typeof politeGet = politeGet): Promise<string[]> {
  const titles: string[] = [];
  let cont: Record<string, string> = {};
  do {
    const answer = await api({ action: "query", list: "categorymembers", cmtitle: `Kategorie:${category}`, cmlimit: "500", cmnamespace: "0", ...cont }, log, get);
    for (const member of answer.query?.categorymembers ?? []) titles.push(member.title);
    cont = answer.continue ?? {};
  } while (Object.keys(cont).length > 0);
  return titles;
}

async function readPages(category: string, titles: readonly string[], log: Log, get: typeof politeGet): Promise<Page[]> {
  const batches = Array.from({ length: Math.ceil(titles.length / BATCH) }, (_, index) => titles.slice(index * BATCH, (index + 1) * BATCH));
  const pages: Page[] = [];
  await eachAtOnce(batches, CONCURRENCY, async (batch) => {
    const answer = await api({ action: "query", prop: "revisions", rvprop: "content", rvslots: "main", titles: batch.join("|") }, log, get);
    for (const page of answer.query?.pages ?? []) pages.push({ title: page.title, category, text: page.revisions?.[0]?.slots.main.content ?? "" });
  });
  return pages;
}

/** The address of each file on the wiki's CDN, by file name (the API normalises `_` and the first letter). */
export async function fileUrls(names: readonly string[], log: Log, get: typeof politeGet = politeGet): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const batches = Array.from({ length: Math.ceil(names.length / BATCH) }, (_, index) => names.slice(index * BATCH, (index + 1) * BATCH));
  await eachAtOnce(batches, CONCURRENCY, async (batch) => {
    const answer = await api({ action: "query", prop: "imageinfo", iiprop: "url", titles: batch.map((name) => `Datei:${name}`).join("|") }, log, get);
    const renamed = new Map((answer.query?.normalized ?? []).map((entry) => [entry.to, entry.from]));
    for (const page of answer.query?.pages ?? []) {
      const url = page.imageinfo?.[0]?.url;
      if (page.missing || !url) continue;
      const asked = renamed.get(page.title) ?? page.title;
      out.set(asked.replace(/^Datei:/, ""), url);
    }
  });
  return out;
}

export type GermanRun = { rows: { row: LanguageFile; body: Uint8Array }[]; plan: GermanPlan; pages: number; noAddress: string[]; notHeld: string[]; notImages: string[] };

/** Plans the pages, asks the wiki for each file's address and downloads it. A file with no address, a 404 or a body that is no image is listed, never an error. */
export async function readGerman(pages: readonly Page[], cards: Parameters<typeof planGerman>[1], log: Log, get: typeof politeGet = politeGet): Promise<GermanRun> {
  const plan = planGerman(pages, cards);
  const urls = await fileUrls(plan.files.map((entry) => entry.file), log, get);
  const run: GermanRun = { rows: [], plan, pages: pages.length, noAddress: [], notHeld: [], notImages: [] };
  await eachAtOnce(plan.files, CONCURRENCY, async (entry) => {
    const url = urls.get(entry.file) ?? urls.get(entry.file.replaceAll("_", " "));
    if (!url) {
      run.noAddress.push(`${entry.title} (${entry.file})`);
      return;
    }
    const { status, body } = await get(url, log);
    if (status === 404) {
      run.notHeld.push(`${entry.title} (${entry.file})`);
      return;
    }
    if (status !== 200) throw new Error(`GET ${url} answered ${status}`);
    try {
      run.rows.push({ row: languageRow({ code: entry.code, url }, body), body });
    } catch (error) {
      if (!(error instanceof NotAnImageError)) throw error;
      run.notImages.push(`${entry.title} (${entry.file})`);
    }
  });
  run.rows.sort((a, b) => a.row.code.localeCompare(b.row.code));
  return run;
}

export async function syncGerman(log: Log = createLog("german")): Promise<SourceRecord> {
  const pages: Page[] = [];
  for (const category of GERMAN_CATEGORIES) {
    const titles = await listPages(category, log);
    log.info(`Kategorie:${category} lists ${titles.length} pages`);
    pages.push(...(await readPages(category, titles, log, politeGet)));
  }
  const run = await readGerman(pages, loadCards(), log);
  const total = run.rows.reduce((sum, item) => sum + item.row.size, 0);
  log.info(`${run.rows.length} pictures held (${bytes(total)}) from ${run.pages} pages`);
  const say = (label: string, list: readonly string[]) => {
    if (list.length > 0) log.warn(`${list.length} ${label}: ${list.join("; ")}`);
  };
  say("pages are not card pages", run.plan.notCardPages);
  say("card pages could not be placed", run.plan.unmapped.map((entry) => `${entry.title} (${entry.why})`));
  say("pages name a type that is not the card's (dropped)", run.plan.typeMismatch.map((entry) => `${entry.title} is ${entry.german}, ${entry.code} is ${entry.ours}`));
  say("pages link another RingsDB code than their number gives (dropped)", run.plan.codeMismatch.map((entry) => `${entry.title} is ${entry.code}, links ${entry.linked}`));
  say("pages are superseded by another page of the same card", run.plan.superseded.map((entry) => `${entry.title} (${entry.code})`));
  say("files have no address on the wiki", run.noAddress);
  say("files answered 404", run.notHeld);
  say("files are no image", run.notImages);
  return languageRecord("german", GERMAN_SITE, run.rows.map((item) => item.row), keepOriginals("german", run.rows));
}
