import type { Card } from "../../../src/catalog/card-facts.ts";
import { createLog, bytes, type Log } from "../../log.ts";
import { loadCards } from "../load-cards.ts";
import { PLAYER_TYPES } from "../printed/pool.ts";
import type { SourceRecord } from "./fetch.ts";
import { eachAtOnce, keepOriginals, languageRecord, languageRow, NotAnImageError, politeGet, type LanguageFile } from "./language-pictures.ts";

// The Spanish card pictures of Susurros del Bosque Viejo (docs/architecture.md, Language pictures on every platform; plan docs/plans/spanish-german-pictures.md): the file rule is
// `/images/cartas/<code>.png`, `<code>` being the RingsDB code, so no map is needed. The site holds player cards only; an encounter code answers 404. A 404 is a card the site does not
// hold, never an error. Fan-made (ALeP) cards are out of scope. Each file is kept in .cache/pictures-spanish and pinned; run only when named (`pnpm data sync spanish`).
export const SPANISH_SITE = "https://susurrosdelbosqueviejo.com";
const CONCURRENCY = 3;

/** The address of a card's picture on the site. */
export const spanishUrl = (code: string): string => `${SPANISH_SITE}/images/cartas/${code}.png`;

/** The codes to ask: the official (no origin) player cards, once each, sorted. */
export function spanishCodes(cards: readonly Pick<Card, "code" | "type" | "origin">[]): string[] {
  return [...new Set(cards.filter((card) => card.origin === undefined && PLAYER_TYPES.has(card.type)).map((card) => card.code))].sort();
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
  const total = run.rows.reduce((sum, item) => sum + item.row.size, 0);
  log.info(`${run.rows.length} pictures held (${bytes(total)}) of ${run.asked} codes asked, ${run.notHeld} not held`);
  if (run.notImages.length > 0) log.warn(`${run.notImages.length} codes answered 200 with something that is no image: ${run.notImages.join(", ")}`);
  return languageRecord("spanish", SPANISH_SITE, run.rows.map((item) => item.row), keepOriginals("spanish", run.rows));
}
