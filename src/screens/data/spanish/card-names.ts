// The Spanish names and search words of catalog.db's card_words (docs/architecture.md, Spanish card text), each read in one query once per catalog, on the first
// list that asks (src/play/cards/spanish/card-names.ts). The catalog is read-only while the app runs; a WeakMap frees an entry with its handle.
import { and, eq, sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { cardWords } from "../../../catalog/schema";
import type { SpanishCardWords, SpanishNames, SpanishWords } from "../../../play/cards/spanish/card-names";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

const names = new WeakMap<object, SpanishNames>();
const words = new WeakMap<object, SpanishWords>();

// A catalog built before card_words holds no Spanish: every list then reads in English, and no read throws inside a render.
function holdsWords<TRun>(catalog: Db<TRun>): boolean {
  return catalog.select({ name: sql<string>`name` }).from(sql`sqlite_master`).where(sql`type = 'table' AND name = 'card_words'`).all().length > 0;
}

// Side A is the card as a list names it; side B's own title shows on the card.
const sideA = and(eq(cardWords.language, "es"), eq(cardWords.side, "A"));

export function spanishNamesOf<TRun>(catalog: Db<TRun>): SpanishNames {
  let found = names.get(catalog);
  if (!found) {
    const rows = holdsWords(catalog) ? catalog.select({ code: cardWords.code, name: cardWords.name }).from(cardWords).where(sideA).all() : [];
    found = new Map(rows.flatMap((row) => (row.name === null ? [] : [[row.code, row.name] as const])));
    names.set(catalog, found);
  }
  return found;
}

export function spanishWordsOf<TRun>(catalog: Db<TRun>): SpanishWords {
  let found = words.get(catalog);
  if (!found) {
    const rows = holdsWords(catalog)
      ? catalog.select({ code: cardWords.code, name: cardWords.name, traits: cardWords.traits, text: cardWords.text, shadow: cardWords.shadow }).from(cardWords).where(sideA).all()
      : [];
    found = new Map(
      rows.map(({ code, name, traits, text, shadow }): [string, SpanishCardWords] => [code, { name, traits, text: text === null || shadow === null ? text : `${text}\n${shadow}` }]),
    );
    words.set(catalog, found);
  }
  return found;
}
