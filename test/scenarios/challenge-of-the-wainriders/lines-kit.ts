import type { Effect } from "../../../src/catalog/boundary.ts";
import { EFFECTS } from "../../../src/effects/index.ts";
import type { Modifier, ScenarioState } from "../../../src/rules/core/state.ts";
import { heldAmount, updateCard } from "../../../src/rules/core/state.ts";
import { settle } from "../../../src/rules/engine/machine.ts";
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

/** The circuit as the Setup builds it, The Challengers at `challengers` steps and The Wainriders at `wainriders` (the quest stage is the one The Challengers is at). `base` is the state to build on (the table's own by default). */
export function circuit(made: Made, challengers = 0, wainriders = 0, base?: ScenarioState): ScenarioState {
  const built = run(made, run(made, opened(made, base).state, { verb: "BuildCircuit" }), { verb: "PlaceCircuitObjectives", codes: ["22064", "22065"] });
  const held = (code: string, amount: number): Modifier => ({ instanceId: idOf(built, code), sourceId: idOf(built, code), stat: "circuitSteps", amount, until: "endOfGame" });
  const modifiers = [...built.modifiers, ...(challengers > 0 ? [held("22065", challengers)] : []), ...(wainriders > 0 ? [held("22064", wainriders)] : [])];
  const at = idOf(built, STAGES[challengers % 6] ?? "22075");
  const from = built.questStage ?? "";
  const swapped = at === from ? built : { ...built, questStage: at, questDeck: [...built.questDeck.filter((id) => id !== at), from], cards: { ...built.cards, [from]: { ...built.cards[from]!, zone: "questDeck" as const }, [at]: { ...built.cards[at]!, zone: "questStage" as const, face: "B" as const } } };
  return settle(syncConstants({ ...swapped, modifiers }, made.ctx), made.ctx, []);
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
