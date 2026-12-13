import type { Effect } from "../../../catalog/boundary.ts";

import { STAGE_RECORDS } from "./the-nine-are-abroad-stages.ts";

// Records for The Nine are Abroad (alep-standalone-scenarios cycle part 2, no campaign card). Every line is read from the scan ledger (data/printed/). Readings are in docs/scenarios/alep-standalone-scenarios/the-nine-are-abroad.md (Readings).
// Rules: alep.middle-earth-map, alep.exploring-middle-earth, alep.investigate-rumors, rr.shadow-effects (data/rules/entries.json).
export const AUTHORED_EFFECTS: readonly Effect[] = [...STAGE_RECORDS];

export const AUTHORED_REPLACES: readonly string[] = [];
