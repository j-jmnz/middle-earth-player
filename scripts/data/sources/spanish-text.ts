import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";

import type { Card } from "../../../src/catalog/card-facts.ts";
import { createLog, type Log } from "../../log.ts";
import { loadCards } from "../load-cards.ts";
import { PICTURE_CACHE_DIR, RAW_DIR } from "../paths.ts";
import { combinedPin, writeRaw, type SourceRecord } from "./fetch.ts";
import { eachAtOnce } from "./language-pictures.ts";
import { mismatch, recordOf, siteCodeOf, type MatchCard } from "./spanish-match.ts";
import { textOf, type Folder, type SpanishTextRow } from "./spanish-text-parse.ts";
import { getSpanish, SPANISH_SITE, spanishCards, spanishPlayerRecordUrl, spanishRecordUrl } from "./spanish.ts";

// The Spanish card text of Susurros del Bosque Viejo (docs/architecture.md, Spanish card text). The records are the ones the picture adapter reads for names and numbers (spanish.ts): a player card or a
// treasure is asked in the player folder first, any other card in the encounter folder, and a record is kept only when it is our card (`mismatch`, spanish-match.ts). Each answer is kept as it comes in
// .cache/spanish-text, so a second run asks only the codes the site gave no answer for; delete the folder to ask all again. The parsed records are data/raw/spanish/text.json; `pnpm data build` checks them (scripts/data/spanish/checks.ts).
// Run only when named (`pnpm data sync spanish-text`).

const CONCURRENCY = 3;
const PACE_MS = 200;
const PLAYER_FOLDER: ReadonlySet<string> = new Set(["hero", "ally", "attachment", "event", "player-side-quest", "contract", "player-objective", "treasure"]);

export const spanishTextRawPath = path.join(RAW_DIR, "spanish", "text.json");
export const spanishTextCacheDir = path.join(path.dirname(PICTURE_CACHE_DIR), "spanish-text");

export type TextRun = { rows: SpanishTextRow[]; asked: number; refused: { code: string; reason: string }[] };

/**
 * Asks each card's record. `hover` is the card text of the site's answer for a code in a folder ("" when the site holds none).
 * A campaign card is not asked (the site has none), and a code of ours that is another card's there (10160) is not asked in the encounter folder.
 */
export async function askSpanishText(cards: readonly MatchCard[], hover: (folder: Folder, code: string) => Promise<string>): Promise<TextRun> {
  const asked = cards.filter((card) => card.type !== "campaign");
  const run: TextRun = { rows: [], asked: asked.length, refused: [] };
  const renumbered = new Set(cards.filter((card) => siteCodeOf(card.code) !== card.code).map((card) => siteCodeOf(card.code)));
  const taken = (code: string): boolean => siteCodeOf(code) === code && renumbered.has(code);
  await eachAtOnce(asked, CONCURRENCY, async (card) => {
    const folders: Folder[] = PLAYER_FOLDER.has(card.type) ? ["player", "encounter"] : ["encounter"];
    let reason: string | null = null;
    for (const folder of folders) {
      if (folder === "encounter" && taken(card.code)) continue;
      const answer = await hover(folder, card.code);
      const why = mismatch(card, recordOf(answer));
      const words = why === null ? textOf(answer) : null;
      if (words) {
        run.rows.push({ code: card.code, folder, ...words });
        return;
      }
      // The refusal of a record that is another card says more than "no record".
      if (reason === null || recordOf(answer)) reason = why;
    }
    run.refused.push({ code: card.code, reason: reason ?? "the site has no record of the card" });
  });
  run.rows.sort((a, b) => a.code.localeCompare(b.code));
  run.refused.sort((a, b) => a.code.localeCompare(b.code));
  return run;
}

export const renderSpanishText = (rows: readonly SpanishTextRow[]): string => `{"cards": [\n${rows.map((row) => `  ${JSON.stringify(row)}`).join(",\n")}\n]}\n`;

/** The rows a sync wrote, or none before the first. */
export const readSpanishText = (file: string = spanishTextRawPath): SpanishTextRow[] => (existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as { cards: SpanishTextRow[] }).cards : []);

/** The cached answer of a code, asked once. */
export function cachedHover(log: Log, dir: string = spanishTextCacheDir, send: typeof fetch = fetch, pace = PACE_MS): (folder: Folder, code: string) => Promise<string> {
  let asked = 0;
  return async (folder, code) => {
    const file = path.join(dir, folder, `${siteCodeOf(code)}.html`);
    if (existsSync(file)) return readFileSync(file, "utf8");
    const url = folder === "player" ? spanishPlayerRecordUrl(code) : spanishRecordUrl(code);
    const { status, body } = await getSpanish(url, log, send);
    if (status !== 200 && status !== 404) throw new Error(`GET ${url} answered ${status}`);
    const answer = status === 200 ? ((JSON.parse(new TextDecoder().decode(body)) as { textout?: string | null } | null)?.textout ?? "") : "";
    // The site answers 500 for a code it does not know, and would for a fault of its own, so only a real answer is kept. Written whole or not at all: an interrupted run leaves no cut file.
    if (status === 200) {
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(`${file}.tmp`, answer);
      renameSync(`${file}.tmp`, file);
    }
    asked += 1;
    if (asked % 250 === 0) log.info(`${asked} records asked`);
    await new Promise((resolve) => setTimeout(resolve, pace));
    return answer;
  };
}

export async function syncSpanishText(log: Log = createLog("spanish-text")): Promise<SourceRecord> {
  const cards = spanishCards(loadCards()) as Card[];
  const run = await askSpanishText(cards, cachedHover(log));
  log.info(`${run.rows.length} records of ${run.asked} cards asked; ${run.refused.length} cards have none`);
  log.debug(run.refused.map(({ code, reason }) => `  ${code}: ${reason}`).join("\n"));
  const raw = writeRaw("spanish/text.json", SPANISH_SITE, renderSpanishText(run.rows));
  const note = "The printed Spanish texts from the card records of Susurros del Bosque Viejo, compared once with the text files of Wilk. Both are credited.";
  return { id: "spanish-text", site: SPANISH_SITE, pin: { kind: "sha256", value: combinedPin([raw]) }, fetchedAt: new Date().toISOString(), files: [raw], note };
}
