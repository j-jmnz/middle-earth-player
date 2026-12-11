import type { Condition, Instruction, InstructionOf, PickSpec } from "../../../catalog/boundary.ts";

// The pieces the records of Fire on the Eastemnet share (fire-on-the-eastemnet.ts, fire-on-the-eastemnet-quest.ts). This file holds no record, so the authored barrel leaves it out.
// The steeds are the eorl family's (src/rules/families/eorl/steeds.ts); the readings of each line are in docs/scenarios/oaths-of-the-rohirrim/fire-on-the-eastemnet.md.
export const WILD_STEEDS = "302052";
export const CAPTURED_STEEDS = "302053";
export const MORGAHK = "302054";
export const SHORES_OF_ANDUIN = "302055";
export const ORC_BATTALION = "300041";
export const STAGE_1 = "302068";
export const STAGE_2 = "302069";
export const STAGE_3 = "302070";

/** The enemies in play, staged or engaged, and those in the staging area. */
export const ENEMIES_IN_PLAY: PickSpec = { type: "enemy", control: "any", staging: true };
export const ENEMIES_IN_STAGING: PickSpec = { type: "enemy", control: "any", stagingOnly: true };
export const MORGAHK_ENEMY: PickSpec = { type: "enemy", control: "any", staging: true, names: ["Morgahk"] };

/** "There are more steeds on Wild Steeds than on Captured Steeds": the strict comparison, so a tie fails. */
export const MORE_WILD: Extract<Condition, { kind: "less" }> = { kind: "less", left: { steeds: "captured" }, right: { steeds: "wild" } };
/** "There are no steeds on Wild Steeds" and "no steeds remaining here". */
export const NO_WILD: Condition = { kind: "less", left: { steeds: "wild" }, right: 1 };
export const NONE_HERE: Condition = { kind: "less", left: { steeds: "self" }, right: 1 };
/** A steed can move: the source holds one, or (for a capture) Wild Steeds does. An either-or option that moves nothing is not offered (rr.effects). */
export const CAN_MOVE = (from: "self" | "attacker", also: "wild" | null): Condition => ({ kind: "any", conditions: [{ kind: "less", left: 0, right: { steeds: from } }, ...(also ? [{ kind: "less", left: 0, right: { steeds: also } } as const] : [])] });
/** A capture changes something: the enemy holds a steed, or Wild Steeds does. */
export const CAN_CAPTURE = (from: "self" | "attacker"): Condition => CAN_MOVE(from, "wild");

export const EACH_PLAYER = (instructions: readonly Instruction[]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions: instructions as never });
export const FIRST_PLAYER = { kind: "firstPlayer" } as const satisfies Condition;
export const NOT_FIRST_PLAYER = { kind: "firstPlayer", is: false } as const satisfies Condition;
export const ACT_AS_FIRST: Instruction = { verb: "ActAs", who: "firstPlayer" };
export const TABLE_FLAG = (stat: "claimsSteeds" | "capturesLeavers" | "capturesLocations" | "morgahkDown"): Instruction => ({ verb: "ModifyStat", stat, amount: 1, until: "whileSourceInPlay", target: "table" });

/** "Discard cards from the encounter deck until an enemy is discarded. Add that card to the staging area" for each player but the first (the first player adds a set-aside enemy instead). */
export const OTHERS_FROM_DISCARD: Instruction[] = [
  { verb: "DiscardUntil", type: "enemy", reshuffle: true, when: NOT_FIRST_PLAYER },
  { verb: "MoveEncounterCard", card: "picked", to: "staging", when: { kind: "all", conditions: [NOT_FIRST_PLAYER, { kind: "matches", card: "picked", pick: { type: "enemy", control: "any" }, inPlay: false }] } },
];

/** Capture order is the first player's when Wild Steeds holds too few steeds: the verb asks (eorl/steeds-verbs.ts), so a record only names the enemies. */
export const CAPTURE_EACH = (each: "enemyInPlay" | "enemyInStaging", when?: Condition): InstructionOf<"CaptureSteeds"> => ({ verb: "CaptureSteeds", each, ...(when ? { when } : {}) });
