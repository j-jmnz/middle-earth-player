import type { Condition, Instruction, PickSpec } from "../../../catalog/boundary.ts";

// The pieces the records of The Aldburg Plot share (the-aldburg-plot.ts, the-aldburg-plot-quest.ts, the-aldburg-plot-clues.ts). This file holds no record, so the authored barrel leaves it out.
export const STAGE_1 = "301035";
export const STAGE_2 = "301036";
export const STAGE_3 = "301037";

export const EACH_PLAYER = (instructions: readonly Instruction[]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions: instructions as never });
export const EACH_SEAT_RAISES = (amount: number): Instruction => ({ verb: "RaiseThreat", amount, who: "eachSeat" });
export const FIRST_PLAYER = { kind: "firstPlayer" } as const satisfies Condition;
export const MANY_PLAYERS = { kind: "count", pick: { type: "player", control: "any" }, min: 3 } as const satisfies Condition;

// "Clue objectives controlled by the players": the Clues attached to heroes (docs/scenarios/oaths-of-the-rohirrim/the-aldburg-plot.md, Readings), counted live. `clues(n)` holds with at least n; `NO_CLUES` with none.
export const CLUE_HELD: PickSpec = { type: "objective", control: "any", controlled: true, clue: true };
export const clues = (min: number): Condition => ({ kind: "count", pick: CLUE_HELD, min });
export const NO_CLUES: Condition = { kind: "count", pick: CLUE_HELD, max: 0 };
export const HERO_WITH_CLUE: PickSpec = { type: "hero", control: "you", hasClue: true };

// The set-aside codes: the enemies a Travel cost or stage 3A shuffles or adds, and the cards a side quest adds to the staging area.
export const TOWN_GUARD = "301026";
export const DUNLENDING_AGENTS = "301027";
export const SIDE_QUESTS = ["Red Harvest", "The Prisoner in White", "The Man with the Twisted Lip", "A Fire Rises", "A Case of Identity", "Whisperer in the Darkness"] as const;

export const PICKED_OUT_OF_PLAY = (type: "location" | "enemy"): Extract<Condition, { kind: "matches" }> => ({ kind: "matches", card: "picked", pick: { type, control: "any" }, inPlay: false });
/** "Discard cards from the encounter deck until a <type> is discarded. Add that card to the staging area." */
export const FROM_DISCARD_TO_STAGING = (type: "location" | "enemy"): Instruction[] => [
  { verb: "DiscardUntil", type, reshuffle: true },
  { verb: "MoveEncounterCard", card: "picked", to: "staging", when: PICKED_OUT_OF_PLAY(type) },
];
