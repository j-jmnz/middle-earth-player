// The sheet of an earned feat, built from the card data (docs/design-system-feats.md, A feat's sheet): the record's rows (sheet-model.ts) and what its Share button shares (share/share-fields.ts).
// Used by the Feats screens and by the end-of-game group, so both sheets carry the same Share button.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import type { Feat } from "../../campaign/feats/catalogue";
import type { RunRecord } from "../../campaign/runs";
import { scenarioName } from "../data/campaign-data";
import { cardNames } from "../data/card-names";
import { earnedModel, type SheetModel } from "./sheet-model";
import { featFields } from "./share/share-fields";
import { heroNames, scenarioShareName } from "./share/share-names";

/** `run` is the game that earned the feat (null when it is gone); `recorded` says it is in History. */
export function earnedSheet<TCat>(catalog: BaseSQLiteDatabase<"sync", TCat>, feat: Feat, at: number, run: RunRecord | null, recorded: boolean): SheetModel {
  const codes = run?.heroes.flat() ?? [];
  const names = cardNames(catalog, codes);
  const share = featFields(feat, at, run, run ? scenarioShareName(run.scenarioId) : null, heroNames(catalog, codes));
  return earnedModel(feat, at, run, recorded, scenarioName, (code) => names.get(code) ?? code, share);
}
