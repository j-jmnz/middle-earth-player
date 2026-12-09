import type { Condition, Instruction, PickSpec } from "../../../catalog/boundary.ts";

// The pieces the records of The Gap of Rohan share (the-gap-of-rohan.ts, the-gap-of-rohan-quest.ts): the card codes, the picks and the conditions. This file holds no record, so the authored barrel leaves it out.
export const GALMOD = "303084";
export const ESCORT = "303085";
export const SNOWBANK = "303088";
export const UNNATURAL_COLD = "303095";
export const STAGE_1 = "303097";
export const STAGE_2 = "303098";
export const STAGE_3 = "303099";
export const STAGE_4 = "303100";

export const EACH_PLAYER = (instructions: readonly Instruction[]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions: instructions as never });
export const CAN_PICK = (pick: PickSpec): Extract<Condition, { kind: "canPick" }> => ({ kind: "canPick", pick });
export const NOT_FIRST: Condition = { kind: "not", condition: { kind: "firstPlayer" } };
export const IN_STAGING: Extract<Condition, { kind: "sourceIn" }> = { kind: "sourceIn", zone: "staging" };
export const PHASE = (is: "Quest" | "Encounter" | "Resource"): Extract<Condition, { kind: "phase" }> => ({ kind: "phase", is });

// "Gálmód" (the objective in the staging area, guarded or not) and "Gálmód's Escort" (the enemy in the staging area).
export const GALMOD_OBJECTIVE: PickSpec = { type: "objective", control: "any", stagingOnly: true, names: ["Gálmód"] };
export const GALMOD_GUARDED: PickSpec = { ...GALMOD_OBJECTIVE, hasGuard: true };
export const GALMOD_FREE: PickSpec = { ...GALMOD_OBJECTIVE, hasGuard: false };
export const ESCORT_ENEMY: PickSpec = { type: "enemy", control: "any", staging: true, names: ["Gálmód’s Escort"] };
export const ESCORT_STAGED: PickSpec = { type: "enemy", control: "any", stagingOnly: true, names: ["Gálmód’s Escort"] };

// A character the actor controls, ready or not.
export const MY_READY_CHARACTER: PickSpec = { type: "character", control: "you", state: "ready" };
export const MY_CHARACTER: PickSpec = { type: "character", control: "you" };

// "Frostbite X": at the beginning of the round each player exhausts X characters they control (alep.frostbite); the Forced effect of the stage in play, at the beginning of the resource phase.
export const FROSTBITE: Instruction = EACH_PLAYER([{ verb: "ExhaustCharacters", amount: { frostbite: true } }]);
