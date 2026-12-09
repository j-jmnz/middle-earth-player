// Rules: rr.replacement-effects, rr.step-3-4, rr.first-player, alep.caves-movement (data/rules/entries.json); ledger lines 304142:B:1, 304143:B:1 (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, The Caves Map, Progress).
// "Progress that would be placed here is instead distributed among caves that contain player tokens" (stage 1B) or "among any caves in play" (stage 2B): a stage that holds the flag `progressToCaves` (the amount is 1 for the caves with a token, 2 for any cave) takes none;
// the first player splits what it would take among the caves, in whole numbers, one point at a time. One cave takes it all with no question. Progress on a cave is only added to and spent: a cave is never explored.
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { currentCause, ruleCause } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { heldAmount, livingSeats, updateCard, type ScenarioState } from "../../../core/state.ts";
import type { PrintedCard } from "../../../core/printed.ts";
import { pushEffectFrame } from "../../../interpret/effect-frames.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { askTarget } from "../../../windows/choices.ts";
import type { Focus } from "../../index.ts";
import { caveOfSeat } from "./map.ts";

/** The caves that may take the progress the stage redirects: the caves a living player's token is on (`tokens`), or every cave. */
export function progressCaves(state: ScenarioState, any: boolean): string[] {
  const caves = state.caves;
  if (!caves) return [];
  if (any) return [...caves.cells];
  const marked = new Set(livingSeats(state).map((seat) => caveOfSeat(state, seat)));
  return caves.cells.filter((id) => marked.has(id));
}

function place(state: ScenarioState, cave: string, amount: number, steps: EngineStep[]): ScenarioState {
  if (amount <= 0) return state;
  steps.push({ kind: "progress", targetId: cave, amount, cause: currentCause(steps, ruleCause("rr.replacement-effects")) });
  return updateCard(state, cave, { progress: (state.cards[cave]?.progress ?? 0) + amount });
}

/** The current quest stage places its progress on the caves (`progressToCaves`), so the progress a player card's effect would put on the stage is ignored: a cave is immune to player card effects (faq.legolas-immune-location). What an active location takes comes first. */
export function stageDropsPlayerProgress(state: ScenarioState): boolean {
  return state.caves != null && state.questStage != null && heldAmount(state, state.questStage, "progressToCaves") > 0;
}

/**
 * `amount` progress is about to be placed on `targetId` (families/quest/blizzard.ts redirectProgress): the stage that holds `progressToCaves` takes none. With one cave to take it, it is placed at once; with several a frame asks the first player.
 * Returns what still goes on the target: 0 when the caves took it, `amount` when the stage redirects nothing.
 */
export function cavesRedirect(state: ScenarioState, targetId: string, amount: number, _cards: ReadonlyMap<string, PrintedCard>, steps: EngineStep[]): { state: ScenarioState; remaining: number } {
  const mode = state.caves != null && targetId === state.questStage ? heldAmount(state, targetId, "progressToCaves") : 0;
  if (mode === 0 || amount <= 0) return { state, remaining: amount };
  const eligible = progressCaves(state, mode === 2);
  const [only] = eligible;
  if (eligible.length === 0) return { state, remaining: 0 };
  if (eligible.length === 1 && only) return { state: place(state, only, amount, steps), remaining: 0 };
  const framed = pushEffectFrame(state, { frame: "forced", sourceId: targetId, actor: state.firstPlayer, peril: false, effectId: `${state.cards[targetId]?.code ?? ""}:redirect`, instructions: [{ verb: "DistributeCaveProgress", amount, ...(mode === 2 ? { any: true as const } : {}) }], cancel: null, blockCancel: null, cause: ruleCause("rr.replacement-effects") }, steps);
  return { state: framed, remaining: 0 };
}

/** DistributeCaveProgress: the actor (the first player) puts the points one at a time on the caves; a chosen cave takes one, and the question comes back until none is left. */
export function distributeCaveProgress(state: ScenarioState, instruction: InstructionOf<"DistributeCaveProgress">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const eligible = progressCaves(state, instruction.any === true);
  const [only] = eligible;
  if (eligible.length === 0 || instruction.amount <= 0) return state;
  if (eligible.length === 1 && only) return place(state, only, instruction.amount, steps);
  if (!focus.chosen || !eligible.includes(focus.chosen)) return askTarget(state, { instruction, seat: focus.seat, chosen: null, cause: currentCause(steps, ruleCause("rr.replacement-effects")) }, eligible);
  const next = place(state, focus.chosen, 1, steps);
  return instruction.amount > 1 ? distributeCaveProgress(next, { ...instruction, amount: instruction.amount - 1 }, { ...focus, chosen: undefined }, ctx, steps) : next;
}
