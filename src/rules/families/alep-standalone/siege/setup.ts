// Rules: alep.multiple-stages, alep.west-and-east (data/rules/entries.json); ledger lines 502001:A:1, 502002:A:1, 502005:A:1. The Setup of The Siege of Erebor: the deal's note of the difficulty (`dealSiege`), the four stages built from the quest pile (`buildStages`)
// and the two cards that lie in their own area, outside the stages (`putOutsideStages`).
import type { Difficulty } from "../../../../catalog/scenario-data.ts";
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { type ScenarioState, updateCard } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import { pushCardEffects } from "../../../interpret/effect-frames.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { effectsOf } from "../../../windows/listen.ts";
import type { Focus } from "../../index.ts";
import type { SiegeStage } from "./types.ts";

export const SIEGE_SCENARIO = "the-siege-of-erebor";

/** The deal's note: the game has stages (none built yet) and plays on Easy or not. A game of another scenario is left as it is. */
export function dealSiege(state: ScenarioState, difficulty: Difficulty | undefined): ScenarioState {
  if (state.scenarioId !== SIEGE_SCENARIO) return state;
  return { ...state, separate: true, siege: { stages: [], at: [0, 0], easy: difficulty === "Easy", chosen: 0 } };
}

/** BuildStages (502001:A:1): the main quest cards of stages 2 to 5 take the four stages from east to west (the stage 5 card, Erebor, the westmost), side B up, and their When Revealed effects resolve in the order 2A, 3A, 4A, 5A. */
export function buildStages(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const siege = state.siege;
  if (!siege || siege.stages.length > 0) return state;
  const numbered = state.questDeck.flatMap((id) => {
    const at = state.stages.findIndex((stage) => stage.code === state.cards[id]?.code);
    return at > 0 ? [{ id, num: at + 1 }] : [];
  });
  const west = [...numbered].sort((left, right) => right.num - left.num);
  const stages: SiegeStage[] = west.map((entry) => ({ num: entry.num, quest: null, staging: [], active: null }));
  let next: ScenarioState = { ...state, siege: { ...siege, stages } };
  for (const [index, entry] of west.entries()) next = updateCard(moveCard(next, entry.id, { zone: "questStage", seat: next.seatCount + index }), entry.id, { face: "B", progress: 0, damage: 0 });
  // The first to resolve is pushed last.
  for (const entry of numbered.sort((left, right) => right.num - left.num)) {
    const code = next.cards[entry.id]?.code ?? "";
    const effects = effectsOf(ctx, code).filter((effect) => effect.timing === "whenRevealed");
    next = pushCardEffects(next, "whenRevealed", entry.id, focus.seat, false, effects, ctx, steps);
  }
  return next;
}

/** PutOutsideStages (502002:A:1): the set-aside card with the code lies faceup in its own area, outside the stages (the zone of the cards that belong to the table, `modeCard`); nothing when no copy is set aside. */
export function putOutsideStages(state: ScenarioState, instruction: InstructionOf<"PutOutsideStages">): ScenarioState {
  const id = state.setAside.find((other) => state.cards[other]?.code === instruction.code);
  return id ? updateCard(moveCard(state, id, { zone: "modeCard" }), id, { face: instruction.flipOnEasy === true && state.siege?.easy === true ? "B" : "A", controller: null }) : state;
}
