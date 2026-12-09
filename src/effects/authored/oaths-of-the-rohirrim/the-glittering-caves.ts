import type { Effect } from "../../../catalog/boundary.ts";

// Records for The Glittering Caves (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md). Every line is read from the scan ledger (data/printed/oaths-of-the-rohirrim.json). Rules: alep.cave,
// alep.caves-map-setup, alep.clues, alep.caves-movement, alep.search-this-cave, rr.forced, rr.shadow-effects (data/rules/entries.json).
const STAGE_1 = "304142";

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 304142:A:1 Setup: Helm's Horn is set aside and Helm is added to the staging area, Stalking side up (the scenario's piles place them); the Caves Map and the Clue deck are set up (alep.caves-map-setup, alep.clues).
  { id: `${STAGE_1}:setup:1`, cardCode: STAGE_1, lines: [`${STAGE_1}:A:1`], timing: "setup", instructions: [{ verb: "SetUpCavesMap" }, { verb: "SetUpClues" }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
