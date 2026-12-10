// The names a share card shows, read from the card data: a hero by its printed name, a scenario by its printed title, each marked fan-made when its set is (docs/design-system.md, Fan-made content).
// The card says so with the word after the name, which is its only mark. Read once when the sheet is built, never in a render.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import type { ShareName } from "../../../campaign/feats/share/fields.ts";
import { scenarioName, scenarioOf } from "../../data/campaign-data";
import { cardMarks } from "../../data/card-names";

/** The hero reader of the codes a run holds: a code the catalogue lacks reads as the code itself. */
export function heroNames<TRun>(catalog: BaseSQLiteDatabase<"sync", TRun>, codes: Iterable<string>): (code: string) => ShareName {
  const byCode = cardMarks(catalog, codes);
  return (code) => byCode.get(code) ?? { name: code, fanMade: false };
}

/** A scenario by name, marked when its scenario file names a fan-made publisher. */
export function scenarioShareName(id: string): ShareName {
  return { name: scenarioName(id), fanMade: scenarioOf(id)?.origin != null };
}
