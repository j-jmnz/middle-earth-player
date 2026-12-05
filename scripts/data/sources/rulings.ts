// The designer rulings read online: A Long Extended Party's Semi-official Errata & FAQ, the page docs/brief.md cites as AEP (FFG's rules
// clarifications, its Q&A and the designer's answers, each a numbered item). The sync reads the page, writes each item's text to
// .cache/rulings and the committed index data/rulings/index.json (number, date, the cards the item names, the sha256 of its text),
// so an agent finds the rulings of a card without a search: `pnpm data query`, `pnpm effects render --checks`, a draft bundle.
// A page of rulings is a reference, not a content source (docs/brief.md, Data sources): no card or rules text is built from it.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { loadCards } from "../load-cards.ts";
import { DATA_DIR, RULINGS_CACHE_DIR } from "../paths.ts";
import { createLog, type Log } from "../../log.ts";
import { parseRulings } from "../rulings/parse.ts";
import { resolveItems } from "../rulings/resolve.ts";
import { RULINGS_CACHE_FILE, RULINGS_URL, type RulingsIndex } from "../rulings/store.ts";
import { combinedPin, fetchBytes, sha256, type SourceFile, type SourceRecord } from "./fetch.ts";

/** The fewest items a read of the page must find: fewer means the page changed its layout, and the index is left as it is. */
const FEWEST_ITEMS = 400;

export async function syncRulings(log: Log = createLog("rulings")): Promise<SourceRecord> {
  const html = new TextDecoder().decode(await fetchBytes(RULINGS_URL, 120_000, log));
  const items = parseRulings(html);
  if (items.length < FEWEST_ITEMS) throw new Error(`${RULINGS_URL} gave ${items.length} numbered items, fewer than ${FEWEST_ITEMS}: its layout changed, so scripts/data/rulings/parse.ts must be read against it`);
  const resolved = resolveItems(items, loadCards());
  const index: RulingsIndex = {
    url: RULINGS_URL,
    items: items.map((item) => ({ id: item.id, date: item.date, source: item.source, sha256: item.sha256, cards: resolved.get(item.id)?.cards ?? [], unresolved: resolved.get(item.id)?.unresolved ?? [] })),
  };
  // The pin is of the items' text, not of the page: the page's HTML changes with every request (its scripts and nonces).
  const cache = `${JSON.stringify(items.map((item) => ({ id: item.id, sha256: item.sha256, text: item.text })), null, 1)}\n`;
  mkdirSync(RULINGS_CACHE_DIR, { recursive: true });
  writeFileSync(path.join(RULINGS_CACHE_DIR, RULINGS_CACHE_FILE), cache);
  mkdirSync(path.join(DATA_DIR, "rulings"), { recursive: true });
  writeFileSync(path.join(DATA_DIR, "rulings", "index.json"), `${JSON.stringify(index, null, 1)}\n`);
  const unresolved = index.items.flatMap((item) => item.unresolved);
  log.info(`${items.length} items, ${index.items.reduce((sum, item) => sum + item.cards.length, 0)} card links, ${unresolved.length} references not placed${unresolved.length > 0 ? ` (${unresolved.join(", ")})` : ""}`);
  const files: SourceFile[] = [{ path: `rulings/${RULINGS_CACHE_FILE}`, url: RULINGS_URL, sha256: sha256(cache), bytes: Buffer.byteLength(cache) }];
  return { id: "rulings", site: RULINGS_URL, pin: { kind: "sha256", value: combinedPin(files) }, fetchedAt: new Date().toISOString(), files };
}
