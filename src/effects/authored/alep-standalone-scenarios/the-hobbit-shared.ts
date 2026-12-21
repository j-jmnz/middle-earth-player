import type { Condition, Instruction, PickSpec } from "../../../catalog/boundary.ts";

// What the records of The Hobbit share (docs/scenarios/alep-standalone-scenarios/alep-the-hobbit.md, Readings): the letter B, the Baggins resource, the players and the picks the encounter cards use.
export const WHILE = { until: "whileSourceInPlay" } as const;
export const IN_STAGING = { kind: "sourceIn", zone: "staging" } as const;
export const boonsAtLeast = (min: number): Extract<Condition, { kind: "hobbit" }> => ({ kind: "hobbit", is: "boonsAtLeast", min });
export const B_AT_LEAST_4 = boonsAtLeast(4);
export const B_BELOW_4: Condition = { kind: "not", condition: B_AT_LEAST_4 };
export const MY_CHARACTER: PickSpec = { type: "character", control: "you" };
export const MY_READY_CHARACTER: PickSpec = { type: "character", control: "you", state: "ready" };
export const FIRST_READY_CHARACTER: PickSpec = { type: "character", control: "any", controlledBy: "firstPlayer", state: "ready" };
export const BILBO_HERO: PickSpec = { type: "hero", control: "any", names: ["Bilbo Baggins"] };
type PerPlayer = Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"];
export const eachPlayer = (instructions: PerPlayer): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
