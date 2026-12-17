import type { Effect } from "../../../catalog/boundary.ts";

import { ENCOUNTER_RECORDS } from "./the-scouring-of-the-shire-encounter.ts";
import { SIDE_QUEST_RECORDS } from "./the-scouring-of-the-shire-side-quests.ts";
import { SHARKEY_RECORDS } from "./the-scouring-of-the-shire-sharkey.ts";
import { STAGE_RECORDS } from "./the-scouring-of-the-shire-stages.ts";

// Records for The Scouring of the Shire (alep-standalone-scenarios cycle part 1, no campaign card). Every line is read from the scan ledger (data/printed/); a line a template already writes (pnpm data build) or another card prints
// word for word needs no record here. `pnpm effects draft the-scouring-of-the-shire` writes the bundle of open lines and the effect-author agent turns it into records.
// Rules: TODO name the rule ids the records implement (data/rules/entries.json).
// TODO: wrap the list in withCopies(...) from ../reprint.ts when a card takes the records of another card's identical line.
export const AUTHORED_EFFECTS: readonly Effect[] = [...STAGE_RECORDS, ...SHARKEY_RECORDS, ...SIDE_QUEST_RECORDS, ...ENCOUNTER_RECORDS];

export const AUTHORED_REPLACES: readonly string[] = [];
