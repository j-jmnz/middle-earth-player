import type { Effect, Instruction } from "../../../catalog/boundary.ts";

import { copyLines, withCopies } from "../reprint.ts";

// The quest cards of The Glittering Caves (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, The Caves Map, Clues and the Clue deck): Search the Caves 304142 and Find Helm's Horn 304143. Rules: alep.caves-map-setup, alep.clues, alep.caves-movement,
// alep.search-this-cave, rr.replacement-effects, rr.first-player, rr.winning-the-game (data/rules/entries.json).
export const STAGE_1 = "304142";
export const STAGE_2 = "304143";
export const HORN = "304111";
const HOLD = "whileSourceInPlay";
type Stat = Extract<Instruction, { verb: "ModifyStat" }>["stat"];
const stat = (name: Stat, amount: number, target: "self" | "table"): Instruction => ({ verb: "ModifyStat", stat: name, amount, until: HOLD, target });

// "Travel Action: Any player may remove 4 progress tokens from their current cave to move to a connected cave. There is no limit to the number of times a player may trigger this effect." (304142:B:2, 304143:B:2): the progress is a cost the cave must hold (`progressHere`), the move needs a connected cave.
const TRAVEL_ACTION: Effect = {
  id: `${STAGE_1}:action:1`,
  cardCode: STAGE_1,
  lines: [`${STAGE_1}:B:2`],
  timing: "action",
  condition: { kind: "all", conditions: [{ kind: "phase", is: "Travel" }, { kind: "cave", where: "progressHere", atLeast: 4 }, { kind: "cave", where: "canMove" }] },
  instructions: [{ verb: "RemoveProgressFromCave", amount: 4 }, { verb: "MovePlayerToken", to: "connected" }],
};

export const STAGES: readonly Effect[] = withCopies([
  // 304142 Search the Caves. A:1 Setup: Helm's Horn is set aside and Helm is added to the staging area, Stalking side up (the scenario's piles place them); the Caves Map and the Clues are set up (alep.caves-map-setup, alep.clues).
  { id: `${STAGE_1}:setup:1`, cardCode: STAGE_1, lines: [`${STAGE_1}:A:1`], timing: "setup", instructions: [{ verb: "SetUpCavesMap" }, { verb: "SetUpClues" }] },
  // B:1: the progress that would be placed here is distributed among the caves with a player token (the flag `progressToCaves`, 1: eorl/caves/progress.ts, read where progress goes on a quest stage); the progress a player card effect would place on the stage, after the active location took its part, is ignored (a cave is immune to player card effects, faq.legolas-immune-location; eorl/caves/progress.ts stageDropsPlayerProgress).
  { id: `${STAGE_1}:constant:1`, cardCode: STAGE_1, lines: [`${STAGE_1}:B:1`], timing: "constant", instructions: [stat("progressToCaves", 1, "self")] },
  TRAVEL_ACTION,
  // B:3: "When there is exactly 1 undamaged cave remaining, immediately advance to stage 2": heard when a search has put its damage token (`caveSearched`).
  { id: `${STAGE_1}:forced:1`, cardCode: STAGE_1, lines: [`${STAGE_1}:B:3`], timing: "forced", trigger: "caveSearched", condition: { kind: "cave", where: "oneUndamaged" }, instructions: [{ verb: "AdvanceStage" }] },

  // 304143 Find Helm's Horn. A:1 When Revealed: Helm's Horn is attached facedown as a clue to the remaining undamaged cave. B:1: no player can search that cave until every player is at it (the flag `searchNeedsAllPlayers`), and the progress is distributed among any caves (`progressToCaves` 2).
  { id: `${STAGE_2}:whenRevealed:1`, cardCode: STAGE_2, lines: [`${STAGE_2}:A:1`], timing: "whenRevealed", instructions: [{ verb: "AttachHornToUndamaged", code: HORN }] },
  { id: `${STAGE_2}:constant:1`, cardCode: STAGE_2, lines: [`${STAGE_2}:B:1`], timing: "constant", instructions: [stat("searchNeedsAllPlayers", 1, "table"), stat("progressToCaves", 2, "self")] },
  copyLines(STAGE_1, STAGE_2, "B:2"),
  // B:3: "When Helm Hammerhand is defeated, the players win the game": heard when an enemy is destroyed, the subject is Helm (rr.winning-the-game).
  { id: `${STAGE_2}:triggered:1`, cardCode: STAGE_2, lines: [`${STAGE_2}:B:3`], timing: "triggered", trigger: "enemyDestroyed", subject: { type: "enemy", control: "any", staging: true, names: ["Helm Hammerhand"] }, instructions: [{ verb: "WinGame" }] },
]);
