// Rules: alep.middle-earth-map, alep.exploring-middle-earth, alep.investigate-rumors, rr.shadow-effects (data/rules/entries.json).
import type { Effect } from "../../../catalog/boundary.ts";

import { ENEMY_RECORDS } from "./the-nine-are-abroad-enemies.ts";
import { LOCATION_RECORDS } from "./the-nine-are-abroad-locations.ts";
import { RIDER_RECORDS } from "./the-nine-are-abroad-riders.ts";
import { STAGE_RECORDS } from "./the-nine-are-abroad-stages.ts";
import { TREACHERY_RECORDS } from "./the-nine-are-abroad-treacheries.ts";

// The Nine are Abroad (501011 to 501052): the stages and objectives, the Riders, the enemies, the locations, the treacheries and the side quests. Readings: docs/scenarios/alep-standalone-scenarios/the-nine-are-abroad.md.
export const AUTHORED_EFFECTS: readonly Effect[] = [...STAGE_RECORDS, ...RIDER_RECORDS, ...ENEMY_RECORDS, ...LOCATION_RECORDS, ...TREACHERY_RECORDS];

export const AUTHORED_REPLACES: readonly string[] = [];
