// The names a share card shows, read from the card data: a hero by its printed name, a scenario by its printed title, each marked fan-made when its set is (docs/design-system.md, Fan-made content).
// The card says so with the word after the name, which is its only mark. Read once when the sheet is built, never in a render.
import { inArray } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import type { ShareName } from "../../../campaign/feats/share/fields.ts";
import { cards } from "../../../catalog/schema";
import { scenarioName, scenarioOf } from "../../data/campaign-data";

/** The hero reader of the codes a run holds: a code the catalogue lacks reads as the code itself. */
export function heroNames<TRun>(catalog: BaseSQLiteDatabase<"sync", TRun>, codes: Iterable<string>): (code: string) => ShareName {
  const wanted = [...new Set(codes)];
  const rows = wanted.length === 0 ? [] : catalog.select({ code: cards.code, name: cards.name, origin: cards.origin }).from(cards).where(inArray(cards.code, wanted)).all();
  const byCode = new Map(rows.map((row) => [row.code, { name: row.name, fanMade: row.origin != null }]));
  return (code) => byCode.get(code) ?? { name: code, fanMade: false };
}

/** A scenario by name, marked when its scenario file names a fan-made publisher. */
export function scenarioShareName(id: string): ShareName {
  return { name: scenarioName(id), fanMade: scenarioOf(id)?.origin != null };
}
