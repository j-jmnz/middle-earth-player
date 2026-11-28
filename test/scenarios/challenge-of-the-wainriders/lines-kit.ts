import type { Effect } from "../../../src/catalog/boundary.ts";
import { EFFECTS } from "../../../src/effects/index.ts";
import type { ScenarioState } from "../../../src/rules/core/state.ts";
import { flagged, heldAmount, updateCard } from "../../../src/rules/core/state.ts";
import { settle } from "../../../src/rules/engine/machine.ts";
import { withCircuit } from "../../../src/rules/families/mordor/circuit.ts";
import { syncConstants } from "../../../src/rules/interpret/constants.ts";
import { answer, idOf, opened, run, tableFromLayout, type Layout } from "../../harness/scene-kit.ts";

// Test helper. The table of Challenge of the Wainriders for the line tests of the scenario's folder (lines.test.ts, lines-cards.test.ts): the circuit as the Setup builds it, The Challengers and The Wainriders at the steps a test asks, and the moments of a defeated race stage.
export const STAGES = ["22075", "22076", "22077", "22078", "22079", "22080"] as const;
export const CHAMPION = "22066";
/** Encounter cards by the racing result in their lower-right corner (22068 STRAIGHT, 22067 TURN, 220730 WILD) and one with none. */
export const STRAIGHT = "22068";
export const TURN = "22067";
export const WILD = "220730";
export const NO_MARK = "21017";

export const table = (layout: Layout = {}, effects: readonly Effect[] = EFFECTS) => tableFromLayout("challenge-of-the-wainriders", { seats: 1, stage: "22075", phase: "Quest", setAside: ["22064", "22065"], ...layout }, { effects });
export type Made = ReturnType<typeof table>;

/** The circuit as the Setup builds it, The Challengers at `challengers` steps and The Wainriders at `wainriders` (the quest stage is the one The Challengers is at): the objectives enter the staging area and `withCircuit` (the layout field `circuit`) holds the rest. `base` is the state to build on (the table's own by default). */
export function circuit(made: Made, challengers?: number, wainriders?: number, base?: ScenarioState): ScenarioState {
  const start = opened(made, base).state;
  // A state that holds the circuit already (a test built it at other steps) is kept as it is.
  if (flagged(start, "table", "circuit")) {
    // Steps that differ from the held ones are a mistake in the test: the circuit is not rebuilt.
    if ((challengers != null && challengers !== stepsOf(start, "22065")) || (wainriders != null && wainriders !== stepsOf(start, "22064"))) throw new Error("circuit(): the base already holds a circuit at other steps");
    return start;
  }
  const placed = run(made, start, { verb: "PlaceCircuitObjectives", codes: ["22064", "22065"] });
  return settle(syncConstants(withCircuit(placed, challengers ?? 0, wainriders ?? 0), made.ctx), made.ctx, []);
}

export const withProgress = (state: ScenarioState, progress: number): ScenarioState => updateCard(state, state.questStage ?? "", { progress });
export const stepsOf = (state: ScenarioState, code: "22064" | "22065"): number => heldAmount(state, idOf(state, code), "circuitSteps");
export const stageOf = (state: ScenarioState): string | undefined => state.cards[state.questStage ?? ""]?.code;
export const damageOn = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.damage ?? 0;
export const discarded = (state: ScenarioState): string[] => state.encounterDiscard.map((id) => state.cards[id]?.code ?? "");
/** The stages the players completed this round, as the table holds them. */
export const done = (state: ScenarioState, amount: number): ScenarioState => ({ ...state, modifiers: [...state.modifiers, { instanceId: "table", sourceId: "table", stat: "circuitDoneRound", amount, until: "endOfRound" }] });
/** The first player chooses the character who makes the racing test (the first one offered). */
export const decided = (made: Made, state: ScenarioState): ScenarioState => answer({ state, steps: [] }, made.ctx).state;
/** The quest phase's settle of a stage with this much progress, and the choice of the character that makes the test asked. */
export const defeated = (made: Made, challengers: number, progress: number): { asked: ScenarioState; after: ScenarioState } => {
  const asked = settle(withProgress(circuit(made, challengers), progress), made.ctx, []);
  return { asked, after: asked.window?.kind === "choose" ? decided(made, asked) : asked };
};
