// Rules: rr.discard-pile-and-victory-display (data/rules/entries.json). The verbs of the player cards of The Glittering Caves, run by the eorl family (../index.ts): one dispatch, the files of this folder hold the rest.
import type { Instruction } from "../../../../catalog/boundary.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { Focus } from "../../index.ts";
import { shiftInDiscard } from "./discard.ts";

/** The verbs of this folder, listed in the family manifest. `CannotEnterPlay` and `LimitHandPlays` are markers read where a card is played (plays.ts), not run. */
export const HAVENS_VERBS = ["ShiftInDiscard"] as const;

/** Runs a verb of this folder, or returns null when the instruction is not one of them. */
export function runHavens(state: ScenarioState, instruction: Instruction, focus: Focus): ScenarioState | null {
  return instruction.verb === "ShiftInDiscard" ? shiftInDiscard(state, instruction, focus) : null;
}
