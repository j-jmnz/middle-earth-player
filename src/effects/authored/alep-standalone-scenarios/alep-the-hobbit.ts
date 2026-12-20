import type { Effect } from "../../../catalog/boundary.ts";

import { BOON_RECORDS } from "./the-hobbit-boons.ts";
import { RIDDLE_RECORDS, STAGE_RECORDS } from "./the-hobbit-stages.ts";

// Records for The Hobbit (alep-standalone-scenarios cycle part 4, no campaign card). Every line is read from the scan ledger (data/printed/); a line a template already writes (pnpm data build) needs no record here. Rules: alep.the-hobbit-quest-structure, alep.the-hobbit-stages,
// alep.the-hobbit-boons-area, alep.the-hobbit-resolution-effects, alep.the-hobbit-letter-b (data/rules/entries.json).
export const AUTHORED_EFFECTS: readonly Effect[] = [...STAGE_RECORDS, ...BOON_RECORDS, ...RIDDLE_RECORDS];

export const AUTHORED_REPLACES: readonly string[] = [];
