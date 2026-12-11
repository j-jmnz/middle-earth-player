import type { Effect } from "../../../catalog/boundary.ts";

import { CAVE_RECORDS } from "./the-glittering-caves-caves.ts";
import { HELM_RECORDS, HORN_RECORDS } from "./the-glittering-caves-helm.ts";
import { KIT_RECORDS } from "./the-glittering-caves-kit.ts";
import { STAGES } from "./the-glittering-caves-quest.ts";

// Records for The Glittering Caves (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md). Every line is read from the scan ledger (data/printed/oaths-of-the-rohirrim.json). The quest cards are in the-glittering-caves-quest.ts.
// Rules: alep.cave, alep.caves-map-setup, alep.clues, alep.caves-movement, alep.search-this-cave, rr.forced, rr.shadow-effects (data/rules/entries.json).
export const AUTHORED_EFFECTS: readonly Effect[] = [...STAGES, ...HELM_RECORDS, ...HORN_RECORDS, ...KIT_RECORDS, ...CAVE_RECORDS];

export const AUTHORED_REPLACES: readonly string[] = [];
