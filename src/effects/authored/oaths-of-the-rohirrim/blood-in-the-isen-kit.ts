import type { Instruction, PickSpec } from "../../../catalog/boundary.ts";

// The helpers the records of Blood in the Isen share (blood-in-the-isen.ts and blood-in-the-isen-quest.ts).

/** An enemy of this name in the staging area, whoever would control it. */
export const NAMED = (name: string): PickSpec => ({ type: "enemy", control: "any", staging: true, names: [name] });

/** The instructions run for each player, the first player first (rr.first-player). */
export const EACH_PLAYER = (instructions: readonly Instruction[]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions: instructions as never });
