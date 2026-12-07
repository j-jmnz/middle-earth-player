import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

// The pieces the records of The Horse Lord's Ire share (the-horse-lords-ire.ts, the-horse-lords-ire-mounts.ts, the-horse-lords-ire-quest.ts): the quest card codes, the picks and the conditions. This file holds no record, so the authored barrel leaves it out.
export const THRUK = "300075";
export const STAGE_1 = "300091";
export const STAGE_2 = "300092";
export const STAGE_3 = "300093";

export const EACH_PLAYER = (instructions: readonly Instruction[]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions: instructions as never });
// "None": the count of the pick is 0 (an atom, so `all` can hold it).
export const NO_PICK = (pick: PickSpec): Extract<Condition, { kind: "count" }> => ({ kind: "count", pick, max: 0 });
export const CAN_PICK = (pick: PickSpec): Extract<Condition, { kind: "canPick" }> => ({ kind: "canPick", pick });
export const PHASE = (is: "Travel" | "Combat" | "Quest"): Extract<Condition, { kind: "phase" }> => ({ kind: "phase", is });
export const NOT_FIRST: Condition = { kind: "not", condition: { kind: "firstPlayer" } };
export const PICKED_OUT_OF_PLAY = (type: "location" | "enemy"): Extract<Condition, { kind: "matches" }> => ({ kind: "matches", card: "picked", pick: { type, control: "any" }, inPlay: false });

// The Mount objectives: every one in play, those a hero holds (the players control them), those the current player controls, those in the staging area (loose or guarded, not controlled).
export const MOUNT_OBJECTIVE: PickSpec = { type: "objective", control: "any", trait: "Mount" };
export const MOUNTS_HELD: PickSpec = { type: "objective", control: "any", controlled: true, trait: "Mount" };
export const MOUNTS_YOU: PickSpec = { type: "objective", control: "you", controlled: true, trait: "Mount" };
export const MOUNTS_LOOSE: PickSpec = { type: "objective", control: "any", stagingOnly: true, trait: "Mount" };
export const HELD_COUNT = { count: MOUNTS_HELD };

// Vast locations (alep.vast), and the active one: "if the active location is vast" is false with no active location (alep.errata.300021).
export const VAST_LOCATION: PickSpec = { type: "location", control: "any", vast: true };
export const VAST_ACTIVE: PickSpec = { type: "location", control: "any", active: true, vast: true };
export const VAST_STAGED: PickSpec = { type: "location", control: "any", stagingOnly: true, vast: true };
export const NO_VAST_AT_TRAVEL_END: Condition = { kind: "all", conditions: [PHASE("Travel"), NO_PICK(VAST_ACTIVE)] };

export const ALLY_YOU: PickSpec = { type: "ally", control: "you", state: "ready" };
export const CHARACTER_YOU: PickSpec = { type: "character", control: "you" };
export const THIS_ENEMY: PickSpec = { type: "enemy", control: "any", isSource: true };
export const ANY_ENEMY: PickSpec = { type: "enemy", control: "any" };
export const ENEMY_IN_PLAY: PickSpec = { type: "enemy", control: "any", staging: true };
export const HOST_IS_HERO: Condition = { kind: "matches", card: "host", pick: { type: "hero", control: "any" } };
export const FACEDOWN_SHADOW: PickSpec = { type: "enemy", control: "any", staging: true, facedownShadow: true };
export const HOST_IS_ENEMY: Condition = { kind: "matches", card: "host", pick: ANY_ENEMY };
export const ATTACKS_ME: Condition = { kind: "matches", card: "attacker", pick: THIS_ENEMY };
export const IS_GUARD_SELF: PickSpec = { type: "enemy", control: "any", staging: true, isSource: true, isGuard: true };

// Mount costs and effects: a Mount's Action needs it held by a hero; "exhaust it" is the cost.
export const MOUNT_ACTION = (phase: "Combat" | "Quest"): Condition => ({ kind: "all", conditions: [PHASE(phase), { kind: "controlledByPlayers" }] });
export const GUARD_OF_SOURCE = (type: "enemy" | "location"): PickSpec => ({ type, control: "any", staging: true, linkedToSource: true });

// "Forced: After <this> leaves play as an explored location, discard cards from the top of the encounter deck until a <type> is discarded. Add that <type> to the staging area."
export const FROM_DISCARD_TO_STAGING = (type: "location" | "enemy"): Instruction[] => [
  { verb: "DiscardUntil", type, reshuffle: true },
  { verb: "MoveEncounterCard", card: "picked", to: "staging", when: PICKED_OUT_OF_PLAY(type) },
];

// A Rohan location (300021 to 300024): the Forced effect at the end of the travel phase with no vast active location, and the Shadow effect with one.
export const rohan = (code: string, forced: readonly Instruction[], shadow: readonly Instruction[]): Effect[] => [
  { id: `${code}:forced:1`, cardCode: code, lines: [`${code}:A:2`], timing: "forced", trigger: "endOfPhase", condition: NO_VAST_AT_TRAVEL_END, instructions: forced as never },
  { id: `${code}:shadow:1`, cardCode: code, lines: [`${code}:A:3`], timing: "shadow", instructions: shadow as never },
];

// The Mounts' Actions are written with the objective's own name: Flinthoof and Brightmane guarded at Setup, and the Mounts' keywords (Restricted, Guarded) are the printed keywords.
export const FLINTHOOF: PickSpec = { type: "objective", control: "any", stagingOnly: true, names: ["Flinthoof"] };
export const BRIGHTMANE: PickSpec = { type: "objective", control: "any", stagingOnly: true, names: ["Brightmane"] };
export const THRUK_STAGED: PickSpec = { type: "enemy", control: "any", stagingOnly: true, names: ["Thruk"] };
export const FELAROF_STAGED: PickSpec = { type: "objective", control: "any", stagingOnly: true, names: ["Felaróf"] };

// The Orc-host enemies the players take at stage 3A: a code, available while a copy is set aside.
export const ORC_HOST = ["300042", "300043", "300044"] as const;
// An option takes the enemy while a copy is still set aside; the second Choose of stage 3A is left to the other players (the first player's Orc Battalion is one of his two).
export const takeEnemy = (code: string, others?: true): { id: string; requires: Condition; instructions: Instruction[] } => ({
  id: code,
  requires: others ? { kind: "all", conditions: [{ kind: "firstPlayer", is: false }, { kind: "setAsideHas", code }] } : { kind: "setAsideHas", code },
  instructions: [{ verb: "EngageSetAside", code }],
});
