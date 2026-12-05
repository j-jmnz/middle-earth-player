// The rulings read online, by card (FFG's clarifications, its Q&A and the designer's answers). data/rulings/index.json is committed: each numbered item of the rulings page with its date, the
// cards it names and the sha256 of its text. The text itself stays in .cache/rulings (as the rule PDFs stay in .cache/pdf) and is
// written by `pnpm data sync rulings`; with no cache an item is still listed by number, with the page to read.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { DATA_DIR, RULINGS_CACHE_DIR } from "../paths.ts";

export const RULINGS_URL = "https://alongextendedparty.com/semi-official-errata-faq-1-10/";
export const RULINGS_CACHE_FILE = "alep-faq.json";

export type RulingEntry = { id: string; date: string | null; source: number | null; sha256: string; cards: readonly string[]; unresolved: readonly string[] };
export type RulingsIndex = { url: string; items: readonly RulingEntry[] };
export type Ruling = RulingEntry & { text: string | null };

export function loadRulingsIndex(dataDir = DATA_DIR): RulingsIndex {
  const file = path.join(dataDir, "rulings", "index.json");
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as RulingsIndex) : { url: RULINGS_URL, items: [] };
}

/** The cached text of each item, kept only where it is the text the index pins. */
export function loadRulingTexts(index: RulingsIndex, cacheDir = RULINGS_CACHE_DIR): Map<string, string> {
  const file = path.join(cacheDir, RULINGS_CACHE_FILE);
  if (!existsSync(file)) return new Map();
  const pinned = new Map(index.items.map((item) => [item.id, item.sha256]));
  const cached = JSON.parse(readFileSync(file, "utf8")) as { id: string; sha256: string; text: string }[];
  return new Map(cached.filter((item) => pinned.get(item.id) === item.sha256).map((item) => [item.id, item.text]));
}

export function loadRulings(dataDir = DATA_DIR, cacheDir = RULINGS_CACHE_DIR): Ruling[] {
  const index = loadRulingsIndex(dataDir);
  const texts = loadRulingTexts(index, cacheDir);
  return index.items.map((item) => ({ ...item, text: texts.get(item.id) ?? null }));
}

/** The rulings that name each card, by card code. */
export function rulingsByCard(rulings: readonly Ruling[]): Map<string, Ruling[]> {
  const byCard = new Map<string, Ruling[]>();
  for (const ruling of rulings) for (const code of ruling.cards) byCard.set(code, [...(byCard.get(code) ?? []), ruling]);
  return byCard;
}

/**
 * The rulings that name a card, as the lines `pnpm effects render` and a draft bundle print: the whole item, question and
 * answer, since a reading taken from one sentence of an answer can miss what the rest says.
 */
export function rulingLines(rulings: readonly Ruling[]): string[] {
  if (rulings.length === 0) return [];
  const lines = [`Rulings that name this card (${RULINGS_URL}: 1.xx FFG's clarifications, 2.xx its Q&A, 3.xxx the designer's answers; read the whole item before a fix, and cite it):`];
  for (const ruling of rulings) {
    lines.push(`  item ${ruling.id}${ruling.date ? ` (${ruling.date})` : ""}${ruling.text == null ? ": text not cached, run `pnpm data sync rulings` or read the page" : ""}`);
    for (const line of ruling.text?.split("\n") ?? []) lines.push(`    ${line}`);
  }
  return lines;
}
