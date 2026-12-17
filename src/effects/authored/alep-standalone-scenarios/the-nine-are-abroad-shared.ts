import type { Condition, Instruction } from "../../../catalog/boundary.ts";

// What the records of The Nine are Abroad share: the ten Region cards (501001 to 501010, in the printed order), the lasting effect that ends when its source leaves play, the first-player-first loop over the players, and the test for stage 1.
export const BLUE_MOUNTAINS = "501001";
export const ARNOR = "501002";
export const RHOVANION = "501003";
export const HARLINDON = "501004";
export const ERIADOR = "501005";
export const MIRKWOOD = "501006";
export const ENEDWAITH = "501007";
export const ROHAN = "501008";
export const THE_OUTLANDS = "501009";
export const GONDOR = "501010";

export const WHILE = { until: "whileSourceInPlay" } as const;
export const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
export const STAGE_ONE = { kind: "stageIsCurrent", code: "501011" } as const satisfies Condition;
