import type { Card } from "../../../src/catalog/card-facts.ts";
import { createLog, bytes, type Log } from "../../log.ts";
import { loadCards } from "../load-cards.ts";
import { PLAYER_TYPES } from "../printed/pool.ts";
import type { SourceFile, SourceRecord } from "./fetch.ts";
import { eachAtOnce, keepOriginals, languageRecord, languageRow, NotAnImageError, politeGet, type LanguageFile } from "./language-pictures.ts";
import { decodeEntities, mismatch, recordOf, siteCodeOf, type MatchCard, type SiteRecord } from "./spanish-match.ts";

// The Spanish card pictures of Susurros del Bosque Viejo (docs/architecture.md, Language pictures on every platform). The site has two folders: `/images/cartas/<code>.png` for player cards and
// `/images/cartasenc/<code>.png` for encounter cards, `<code>` being the RingsDB code but for the packs `siteCodeOf` renumbers. Each encounter picture is held against the site's own record of its code
// (`mismatch`, spanish-match.ts), since a few codes are another card there. A 404 is a card the site does not hold, never an error. A card with a side B has it beside side A as `<code>.B.png`. Fan-made (ALeP) cards are out of scope.
// Each file is kept in .cache/pictures-spanish as it comes and pinned; `name` in files.json is the site's name of the card (read by the upscale's title check, docs/development.md, Fan-made pictures in a build).
// Run only when named (`pnpm data sync spanish`).
export const SPANISH_SITE = "https://susurrosdelbosqueviejo.com";
const CONCURRENCY = 3;

/** The address of a player card's picture on the site. */
export const spanishUrl = (code: string): string => `${SPANISH_SITE}/images/cartas/${code}.png`;

/** The address of an encounter card's picture on the site, for our code. */
export const spanishEncounterUrl = (code: string): string => `${SPANISH_SITE}/images/cartasenc/${siteCodeOf(code)}.png`;

/** The address of a card's side B, beside its side A. */
export const spanishSideBUrl = (sideA: string): string => sideA.replace(/\.png$/, ".B.png");

/** The address of the site's record of an encounter card, for our code: JSON whose `textout` is the hover text of its quest pages. */
export const spanishRecordUrl = (code: string): string => `${SPANISH_SITE}/newHoverData.php?code=${siteCodeOf(code)}&modo=codee`;

/** The cards to ask: the official ones (no origin), once each, by code. */
export function spanishCards<T extends Pick<Card, "code" | "origin">>(cards: readonly T[]): T[] {
  const byCode = new Map(cards.filter((card) => card.origin === undefined).map((card) => [card.code, card]));
  return [...byCode.values()].sort((a, b) => a.code.localeCompare(b.code));
}

/** The card search's page `page` (a POST of `page` and a sort order, 100 cards a page): the answer's `data-code` links, code and name as the site prints them. */
export const SPANISH_SEARCH = `${SPANISH_SITE}/index.php/juego/cartas`;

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

export type SpanishRun = { rows: LanguageFile[]; asked: number; notHeld: number; notImages: string[]; refused: { code: string; reason: string }[] };
/** A card to ask: its facts, and its side B when it has one. */
export type AskedCard = MatchCard & Pick<Card, "back">;
type Answer = { status: number; body: Uint8Array };

/** The GET of the site. It answers 500 for the record of a code it does not know, which is an answer and no fault, so that one is not asked again. */
export function getSpanish(url: string, log: Log, send: typeof fetch = fetch): Promise<Answer> {
  if (!url.startsWith(`${SPANISH_SITE}/newHoverData.php`)) return politeGet(url, log, send);
  return politeGet(url, log, async (input, init) => {
    const response = await send(input, init);
    return response.status === 500 ? new Response(null, { status: 404 }) : response;
  });
}

const LOST_ISLAND = "Isla Perdida";
const PLAYER_FOLDER: ReadonlySet<string> = new Set([...PLAYER_TYPES, "treasure"]);

/**
 * Asks the site for each card: a player card or a treasure in the player folder, then (a boon, say) in the encounter folder, any other card in the encounter folder alone. A 404 (or a 200 that is no image) is a card it does
 * not hold; any other status throws. An encounter picture whose record is another card, or is absent where one is due, is refused with the reason. A kept card with a
 * side B is asked for it too, and one the site lacks shows the English side B. `keep` stores each kept body as it comes.
 */
export async function askSpanish(cards: readonly AskedCard[], get: (url: string) => Promise<Answer>, keep: (row: LanguageFile, body: Uint8Array) => void): Promise<SpanishRun> {
  const run: SpanishRun = { rows: [], asked: cards.length, notHeld: 0, notImages: [], refused: [] };
  // A code of ours that is another card's on the site (10160) is never asked in the encounter folder.
  const renumbered = new Set(cards.filter((card) => siteCodeOf(card.code) !== card.code).map((card) => siteCodeOf(card.code)));
  const taken = (code: string): boolean => siteCodeOf(code) === code && renumbered.has(code);

  const picture = async (code: string, url: string, side: "A" | "B" = "A"): Promise<{ row: LanguageFile; body: Uint8Array } | null> => {
    const { status, body } = await get(url);
    if (status === 404) return null;
    if (status !== 200) throw new Error(`GET ${url} answered ${status}`);
    try {
      return { row: languageRow({ code, side, url }, body), body };
    } catch (error) {
      if (!(error instanceof NotAnImageError)) throw error;
      run.notImages.push(side === "B" ? `${code}.B` : code);
      return null;
    }
  };
  const record = async (code: string): Promise<SiteRecord | null> => {
    const url = spanishRecordUrl(code);
    const { status, body } = await get(url);
    if (status === 404) return null;
    if (status !== 200) throw new Error(`GET ${url} answered ${status}`);
    const answer = JSON.parse(new TextDecoder().decode(body)) as { textout?: string | null } | null;
    return recordOf(answer?.textout ?? "");
  };

  await eachAtOnce(cards, CONCURRENCY, async (card) => {
    let found = PLAYER_FOLDER.has(card.type) ? await picture(card.code, spanishUrl(card.code)) : null;
    let nameB = "";
    if (!found && !taken(card.code)) {
      found = await picture(card.code, spanishEncounterUrl(card.code));
      if (found) {
        const site = await record(card.code);
        const reason = mismatch(card, site);
        if (reason !== null) {
          run.refused.push({ code: card.code, reason });
          return;
        }
        if (site && site.name !== "") found.row.name = site.name;
        // The facedown side of an uncharted location is Lost Island on every copy; the site's record has side A's name alone.
        nameB = card.back?.text?.startsWith("Uncharted.") ? LOST_ISLAND : (site?.nameB ?? "");
      }
    }
    if (!found) {
      run.notHeld += 1;
      return;
    }
    keep(found.row, found.body);
    run.rows.push(found.row);
    const back = card.back ? await picture(card.code, spanishSideBUrl(found.row.url), "B") : null;
    if (!back) return;
    if (nameB !== "") back.row.name = nameB;
    keep(back.row, back.body);
    run.rows.push(back.row);
  });
  run.rows.sort((a, b) => a.code.localeCompare(b.code) || a.side.localeCompare(b.side));
  run.refused.sort((a, b) => a.code.localeCompare(b.code));
  return run;
}

export async function syncSpanish(log: Log = createLog("spanish")): Promise<SourceRecord> {
  const cards = spanishCards(loadCards());
  log.info(`${cards.length} cards to ask`);
  const originals: SourceFile[] = [];
  const run = await askSpanish(cards, (url) => getSpanish(url, log), (row, body) => {
    originals.push(...keepOriginals("spanish", [{ row, body }]));
    if (originals.length % 250 === 0) log.info(`${originals.length} pictures kept`);
  });
  const names = await askSpanishNames((page) => postSearchPage(page, log));
  for (const row of run.rows) {
    const name = row.name ?? names.get(row.code);
    if (name) row.name = name;
  }
  log.info(`${run.rows.filter((row) => row.name).length} of ${run.rows.length} pictures have a name (the site's search lists ${names.size} cards)`);
  const total = run.rows.reduce((sum, row) => sum + row.size, 0);
  log.info(`${run.rows.length} pictures held (${bytes(total)}), ${run.rows.filter((row) => row.side === "B").length} of them a side B, of ${run.asked} cards asked, ${run.notHeld} not held`);
  if (run.notImages.length > 0) log.warn(`${run.notImages.length} codes answered 200 with something that is no image: ${run.notImages.join(", ")}`);
  if (run.refused.length > 0) log.warn(`${run.refused.length} encounter pictures are not kept, each a different card on the site or one it has no record of:\n${run.refused.map(({ code, reason }) => `  ${code}: ${reason}`).join("\n")}`);
  return languageRecord("spanish", SPANISH_SITE, run.rows, originals);
}
