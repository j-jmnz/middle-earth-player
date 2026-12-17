// Rules: alep.multiple-stages, alep.west-and-east, alep.moves-west-or-east, alep.revealing-the-siege-of-erebor, alep.abandoning-a-main-quest, alep.faq-the-siege-of-erebor (data/rules/entries.json).
import type { Effect } from "../../../catalog/boundary.ts";

import { ENEMY_RECORDS } from "./the-siege-of-erebor-enemies.ts";
import { LOCATION_RECORDS } from "./the-siege-of-erebor-locations.ts";
import { OBJECTIVE_RECORDS } from "./the-siege-of-erebor-objectives.ts";
import { STAGE_RECORDS } from "./the-siege-of-erebor-stages.ts";
import { TREACHERY_RECORDS } from "./the-siege-of-erebor-treacheries.ts";

// The Siege of Erebor (502001 to 502033): the quest cards, the objectives, the enemies, the locations and the treacheries. Readings: docs/scenarios/alep-standalone-scenarios/the-siege-of-erebor.md.
export const AUTHORED_EFFECTS: readonly Effect[] = [...STAGE_RECORDS, ...OBJECTIVE_RECORDS, ...ENEMY_RECORDS, ...LOCATION_RECORDS, ...TREACHERY_RECORDS];

export const AUTHORED_REPLACES: readonly string[] = [];
