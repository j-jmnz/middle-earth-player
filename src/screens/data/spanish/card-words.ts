// The Spanish words of a card from catalog.db (card_words; docs/architecture.md, Spanish card text), read once a card for the session and handed to the card page and the large view (src/play/cards/spanish/card-words.ts).
import { and, eq, sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { cards, cardWords } from "../../../catalog/schema";
import { traitLine } from "../../../play/cards/card-text";
import type { CardWords, CardWordsReader } from "../../../play/cards/spanish/card-words";

export function cardWordsReader<TRun>(catalog: BaseSQLiteDatabase<"sync", TRun>): CardWordsReader {
  const read = new Map<string, CardWords>();
  // A catalog built before card_words holds no Spanish: every card then reads in English, and no read throws inside a render.
  let held: boolean | null = null;
  const holdsWords = () => (held ??= catalog.select({ name: sql<string>`name` }).from(sql`sqlite_master`).where(sql`type = 'table' AND name = 'card_words'`).all().length > 0);
  return (code) => {
    const found = read.get(code);
    if (found) return found;
    const english = catalog.select({ traits: cards.traits, backFace: cards.backFace }).from(cards).where(eq(cards.code, code)).get();
    const words: CardWords = { englishTraits: traitLine(english?.traits), ...(english?.backFace ? { backTraits: traitLine(JSON.stringify(english.backFace.traits)) } : {}) };
    const rows = holdsWords()
      ? catalog
          .select({ side: cardWords.side, name: cardWords.name, traits: cardWords.traits, text: cardWords.text, shadow: cardWords.shadow })
          .from(cardWords)
          .where(and(eq(cardWords.code, code), eq(cardWords.language, "es")))
          .all()
      : [];
    for (const { side, ...row } of rows) words[side] = row;
    read.set(code, words);
    return words;
  };
}
