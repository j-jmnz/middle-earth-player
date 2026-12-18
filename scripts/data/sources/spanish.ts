import type { Card } from "../../../src/catalog/card-facts.ts";
import { createLog, bytes, type Log } from "../../log.ts";
import { loadCards } from "../load-cards.ts";
import { PLAYER_TYPES } from "../printed/pool.ts";
import type { SourceRecord } from "./fetch.ts";
import { eachAtOnce, keepOriginals, languageRecord, languageRow, NotAnImageError, politeGet, type LanguageFile } from "./language-pictures.ts";

// The Spanish card pictures of Susurros del Bosque Viejo (docs/architecture.md, Language pictures on every platform): the file rule is
// `/images/cartas/<code>.png`, `<code>` being the RingsDB code, so no map is needed. The site holds player cards only; an encounter code answers 404. A 404 is a card the site does not
// hold, never an error. Fan-made (ALeP) cards are out of scope. Each file is kept in .cache/pictures-spanish and pinned; the card search names each held card (`name` in files.json, read by the upscale's title check, docs/development.md, Fan-made pictures in a build); run only when named (`pnpm data sync spanish`).
export const SPANISH_SITE = "https://susurrosdelbosqueviejo.com";
const CONCURRENCY = 3;

/** The address of a card's picture on the site. */
export const spanishUrl = (code: string): string => `${SPANISH_SITE}/images/cartas/${code}.png`;

/** The codes to ask: the official (no origin) player cards, once each, sorted. */
export function spanishCodes(cards: readonly Pick<Card, "code" | "type" | "origin">[]): string[] {
  return [...new Set(cards.filter((card) => card.origin === undefined && PLAYER_TYPES.has(card.type)).map((card) => card.code))].sort();
}

/** The card search's page `page` (a POST of `page` and a sort order, 100 cards a page): the answer's `data-code` links, code and name as the site prints them. */
export const SPANISH_SEARCH = `${SPANISH_SITE}/index.php/juego/cartas`;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decodeEntities = (text: string): string => text.replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (all, dec?: string, hex?: string, name?: string) => (dec ? String.fromCodePoint(Number(dec)) : hex ? String.fromCodePoint(parseInt(hex, 16)) : (ENTITIES[(name ?? "").toLowerCase()] ?? all)));

/** The (code, name) pairs of one search-result page. */
export function namesOfPage(html: string): [string, string][] {
  return [...html.matchAll(/data-code="([0-9A-Za-z]+)"[^>]*>([^<]*)</g)].map((match) => [match[1] ?? "", decodeEntities(match[2] ?? "").replace(/\s+/g, " ").trim()]);
}

/** Every card name the site lists: the search is asked page by page, in the site's own order, until a page names no card. `post` is the one request (a body of form fields). */
export async function askSpanishNames(post: (page: number) => Promise<string>, maxPages = 60): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  for (let page = 0; page < maxPages; page += 1) {
    const found = namesOfPage(await post(page));
    if (found.length === 0) break;
    for (const [code, name] of found) if (name !== "" && !names.has(code)) names.set(code, name);
  }
  return names;
}

/** The POST of the search, with the generic User-Agent and one wait for a 429 or 5xx as the picture requests have. */
export async function postSearchPage(page: number, log: Log, send: typeof fetch = fetch): Promise<string> {
  const body = new URLSearchParams({ page: String(page), Ordenar: "card.cycle_id, card.position" });
  for (let attempt = 0; ; attempt += 1) {
    const response = await send(SPANISH_SEARCH, { method: "POST", body, headers: { "user-agent": "ringsplayer-data-sync/1.0" }, signal: AbortSignal.timeout(120_000) });
    if (response.ok) return response.text();
    if (attempt >= 3 || (response.status !== 429 && response.status < 500)) throw new Error(`POST ${SPANISH_SEARCH} page ${page} answered ${response.status}`);
    log.warn(`POST ${SPANISH_SEARCH} page ${page} answered ${response.status}; trying again`);
    await new Promise((resolve) => setTimeout(resolve, 2_000 * 2 ** attempt));
  }
}

export type SpanishRun = { rows: { row: LanguageFile; body: Uint8Array }[]; asked: number; notHeld: number; notImages: string[] };

/** Asks the site for each code. A 404 (or a 200 that is no image) is a card it does not hold; any other status throws. */
export async function askSpanish(codes: readonly string[], get: (url: string) => Promise<{ status: number; body: Uint8Array }>): Promise<SpanishRun> {
  const run: SpanishRun = { rows: [], asked: codes.length, notHeld: 0, notImages: [] };
  await eachAtOnce(codes, CONCURRENCY, async (code) => {
    const url = spanishUrl(code);
    const { status, body } = await get(url);
    if (status === 404) {
      run.notHeld += 1;
      return;
    }
    if (status !== 200) throw new Error(`GET ${url} answered ${status}`);
    try {
      run.rows.push({ row: languageRow({ code, url }, body), body });
    } catch (error) {
      if (!(error instanceof NotAnImageError)) throw error;
      run.notHeld += 1;
      run.notImages.push(code);
    }
  });
  run.rows.sort((a, b) => a.row.code.localeCompare(b.row.code));
  return run;
}

export async function syncSpanish(log: Log = createLog("spanish")): Promise<SourceRecord> {
  const codes = spanishCodes(loadCards());
  log.info(`${codes.length} player-card codes to ask`);
  const run = await askSpanish(codes, (url) => politeGet(url, log));
  const names = await askSpanishNames((page) => postSearchPage(page, log));
  for (const item of run.rows) {
    const name = names.get(item.row.code);
    if (name) item.row.name = name;
  }
  log.info(`${run.rows.filter((item) => item.row.name).length} of ${run.rows.length} pictures have a name (the site lists ${names.size} cards)`);
  const total = run.rows.reduce((sum, item) => sum + item.row.size, 0);
  log.info(`${run.rows.length} pictures held (${bytes(total)}) of ${run.asked} codes asked, ${run.notHeld} not held`);
  if (run.notImages.length > 0) log.warn(`${run.notImages.length} codes answered 200 with something that is no image: ${run.notImages.join(", ")}`);
  return languageRecord("spanish", SPANISH_SITE, run.rows.map((item) => item.row), keepOriginals("spanish", run.rows));
}
