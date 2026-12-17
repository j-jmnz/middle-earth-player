import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

// What the records of The Siege of Erebor share (502001 to 502033). Readings: docs/scenarios/alep-standalone-scenarios/the-siege-of-erebor.md (Readings); the engine is the alep-standalone family's stages
// (src/rules/families/alep-standalone/siege/). A "main quest" line is a verb that names the main quest of a stage; "this stage" is the stage of the card whose effect it is (for a card engaged with a player, that player's).
export const WHILE = { until: "whileSourceInPlay" } as const;
export const EREBOR = "502005";
export const DALE = "502004";
export const RIVERLANDS = "502003";
export const EASTERN_DEFENSES = "502002";
export const HOLD_THE_NORTH = "502006";
export const EASTERN_ASSAULT = "502007";
export const IRON_HILLS = "502008";
export const GATE_OF_EREBOR = "502009";
export const CITY_WALLS = "502019";
export const SMAUG = "502023";
export const eachPlayer = (instructions: Instruction[]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions } as Instruction);
export const MY_CHARACTER: PickSpec = { type: "character", control: "you" };
export const MY_HERO: PickSpec = { type: "hero", control: "you" };
export const MY_ALLY: PickSpec = { type: "ally", control: "you" };
export const IN_STAGING = { kind: "sourceIn", zone: "staging" } as const;
export const ATTACHED = { kind: "sourceIn", zone: "attached" } as const;
export const ENEMY_HERE: PickSpec = { type: "enemy", control: "any", staging: true, atSourceStage: true };
export const ENEMY_ANYWHERE: PickSpec = { type: "enemy", control: "any", staging: true, atAnyStage: true };
export const ALWAYS: Condition = { kind: "count", pick: { type: "hero", control: "any" }, min: 0 };
export const QUESTED_HERE = { kind: "siege", is: "questedHere" } as const;
type SiegeCondition = Extract<Condition, { kind: "siege" }>;
export const siegeIs = (is: "easy" | "onlyErebor" | "fewerEnemiesThanStages" | "questedHere" | "subjectHere" | "damageToHere" | "noEnemiesEastmost" | "actorHere" | "westOfHere" | "eastOfHere" | "damagedHere" | "stageInPlay", extra?: { code?: string; card?: "attacker" }): SiegeCondition => ({ kind: "siege", is, ...extra });
export type { Effect };
