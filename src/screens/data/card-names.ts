import { inArray } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { cards } from "../../catalog/schema";

/** A card's name and whether its set is fan-made. */
export type CardName = { name: string; fanMade: boolean };

/** Card names and fan-made flags by code, read from catalog.db for only the codes a screen shows: one query for both readers below. */
export function cardMarks<TRun>(catalog: BaseSQLiteDatabase<"sync", TRun>, codes: Iterable<string>): Map<string, CardName> {
  const wanted = [...new Set(codes)];
  if (wanted.length === 0) return new Map();
  const rows = catalog.select({ code: cards.code, name: cards.name, origin: cards.origin }).from(cards).where(inArray(cards.code, wanted)).all();
  return new Map(rows.map((row) => [row.code, { name: row.name, fanMade: row.origin != null }]));
}

/** Card names by code, read from catalog.db for only the codes a screen shows. */
export function cardNames<TRun>(catalog: BaseSQLiteDatabase<"sync", TRun>, codes: Iterable<string>): Map<string, string> {
  return new Map([...cardMarks(catalog, codes)].map(([code, card]) => [code, card.name]));
}
