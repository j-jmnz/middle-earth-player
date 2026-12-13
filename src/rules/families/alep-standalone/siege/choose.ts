// Rules: alep.multiple-stages, alep.west-and-east (data/rules/entries.json). The beginning of each round of The Siege of Erebor: each player, starting with the first, chooses the stage they are at until the beginning of the next round; a bar on a main quest that ran "until the
// beginning of the next round" ends here. The seats that make the reveals of the staging step are listed here too: each stage reveals 1 card for each player at it, west to east, or the first player alone reveals 1 + 1 per player while Eastern Assault is in play.
import type { Instruction, InstructionOf } from "../../../../catalog/boundary.ts";
import { ruleCause } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { livingSeats, type ScenarioState } from "../../../core/state.ts";
import { pushEffectFrame } from "../../../interpret/effect-frames.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { seatsAt, stageIndexes } from "./areas.ts";

/** The effect id of a player's choice of stage at the start of a round (the table words its sheet by it). */
export const SIEGE_STAGE_FRAME = "siege:stage";

/** The code of Eastern Assault, whose rule changes the staging step. */
export const EASTERN_ASSAULT = "502007";

/** Eastern Assault lies in play (outside the stages). */
export function easternAssaultIn(state: ScenarioState): string | null {
  return Object.values(state.cards).find((card) => card.code === EASTERN_ASSAULT && card.zone === "modeCard")?.id ?? null;
}

/** The seats that reveal in the staging step, one for each card: the first player alone for Eastern Assault's 1 + 1 per player, else each stage's players in turn from the westmost. Null while no stage is built. */
export function siegeRevealSeats(state: ScenarioState): readonly number[] | null {
  if (!state.siege || state.siege.stages.length === 0) return null;
  if (easternAssaultIn(state) != null) return Array.from({ length: 1 + livingSeats(state).length }, () => state.firstPlayer);
  return stageIndexes(state).flatMap((index) => seatsAt(state, index));
}

/** The question at the beginning of a round: the players choose their stages, in turn from the first player, one frame each. Null once it was asked this round; the marked state when there is nothing to choose. */
export function askStages(state: ScenarioState, _ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  const siege = state.siege;
  if (!siege || siege.stages.length === 0 || siege.chosen === state.round) return null;
  // A bar that ran until the beginning of this round (Esgaroth) ends.
  const lifted = state.modifiers.filter((modifier) => !(modifier.stat === "cannotTakeDamage" && siege.stages.some((stage) => stage.quest === modifier.instanceId)));
  let next: ScenarioState = { ...state, siege: { ...siege, chosen: state.round }, modifiers: lifted.length === state.modifiers.length ? state.modifiers : lifted };
  const open = stageIndexes(next);
  const first = open[0];
  const quest = first == null ? null : (siege.stages[first]?.quest ?? null);
  if (open.length < 2 || quest == null) return next;
  for (const seat of [...livingSeats(next)].reverse()) {
    const choose: Instruction = { verb: "Choose", who: "actor", options: open.map((index) => ({ id: siege.stages[index]?.quest ?? String(index), instructions: [{ verb: "SetStage", stage: index }] })) };
    next = pushEffectFrame(next, { frame: "forced", sourceId: quest, actor: seat, peril: false, effectId: SIEGE_STAGE_FRAME, instructions: [choose], cancel: null, blockCancel: null, cause: ruleCause("alep.multiple-stages") }, steps);
  }
  return next;
}

/** SetStage: the acting seat is at the stage (an engine step of the choice; a stage that left play is not offered). */
export function setStage(state: ScenarioState, instruction: InstructionOf<"SetStage">, seat: number): ScenarioState {
  const siege = state.siege;
  if (!siege || siege.stages[instruction.stage] == null || siege.stages[instruction.stage]?.gone) return state;
  const at: [number, number] = [siege.at[0], siege.at[1]];
  at[seat] = instruction.stage;
  return { ...state, siege: { ...siege, at } };
}
