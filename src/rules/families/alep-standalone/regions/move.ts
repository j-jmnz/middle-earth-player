// Rules: alep.exploring-middle-earth (data/rules/entries.json); ledger lines 501037:A:2, 501050:A:4, and the Travel phase of the map. The group's mark moves: in the Travel phase the first player may move it to the region north, east, south or west of the current one (the first move of the
// round is free, each later one removes 3 progress tokens from the main quest, 1 in Easy Mode), and the Carrock and Charter the Dream-chaser move it by their effects. Every move is announced (`groupMoved`); the travel hooks make the move a Travel to a Region card (families/alep-standalone/index.ts).
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { currentCause, inCause, ruleCause } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { printedOf } from "../../../core/printed.ts";
import { takeProgressOff } from "../../../core/progress.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { TravelHooks } from "../../../interpret/family-manifest.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { askTarget } from "../../../windows/choices.ts";
import { queueEvent } from "../../../windows/queue.ts";
import { pushFrame } from "../../../windows/windows.ts";
import type { Focus } from "../../index.ts";
import { allRegions, orthogonalNeighbors } from "./map.ts";
import { freeMoveUsed, noteFreeMove, noteMet } from "./round.ts";

const STAY = "stay";

/** The progress a move off the free one costs: 3 tokens of the main quest, 1 in Easy Mode. */
const costOf = (state: ScenarioState): number => (!freeMoveUsed(state) ? 0 : state.regions?.easy ? 1 : 3);

/** Whether the main quest holds the progress the next move costs. */
function payable(state: ScenarioState): boolean {
  const stage = state.questStage ? state.cards[state.questStage] : undefined;
  return costOf(state) === 0 || (stage?.progress ?? 0) >= costOf(state);
}

/** The group's mark lies on the region: the enemies on it are met for this round (they may be optionally engaged and make engagement checks), and the move is announced. */
function arrive(state: ScenarioState, to: string, ctx: ReduceContext, seat: number, free: boolean): ScenarioState {
  const regions = state.regions;
  const from = regions?.current;
  if (!regions || !from) return state;
  const here = Object.entries(regions.at).filter(([id, at]) => at === to && printedOf(ctx.cards, state.cards[id]?.code ?? "").type === "enemy").map(([id]) => id);
  const met = here.reduce(noteMet, free ? noteFreeMove(state) : state);
  return queueEvent({ ...met, regions: { ...regions, current: to } }, { trigger: "groupMoved", seat, subject: to, other: from });
}

/** The regions the first player may move to now: the neighbors of the current region while the move is payable. */
export function regionReach(state: ScenarioState): readonly string[] {
  const regions = state.regions;
  return regions?.current && payable(state) ? orthogonalNeighbors(regions, regions.current) : [];
}

/** MoveCurrentRegion: the group moves to `to` at once, free (The Carrock: any other region, and the first player may stay; Charter the Dream-chaser: a region with the Trait other than this one). */
export function moveCurrentRegion(state: ScenarioState, instruction: InstructionOf<"MoveCurrentRegion">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const regions = state.regions;
  if (!regions?.current) return state;
  const trait = instruction.to === "any" ? null : instruction.to.trait;
  const options = allRegions(regions).filter((id) => id !== regions.current && (trait == null || printedOf(ctx.cards, state.cards[id]?.code ?? "").traits.includes(trait)));
  if (options.length === 0) return state;
  const chosen = focus.chosen != null && (options.includes(focus.chosen) || focus.chosen === STAY) ? focus.chosen : options.length === 1 && trait != null ? options[0] : null;
  if (chosen == null) return askTarget(state, { instruction, seat: state.firstPlayer, chosen: null, cause: currentCause(steps, ruleCause("alep.exploring-middle-earth")) }, trait == null ? [...options, STAY] : options);
  return chosen === STAY ? state : arrive(state, chosen, ctx, focus.seat, false);
}

export const regionTravel: TravelHooks = {
  may: (state) => regionReach(state).length > 0,
  reach: (state) => regionReach(state),
  // The move is the Travel itself: the mark moves, the progress is paid, the move is announced, and the travel opportunity stays open for another move (the Forced effects that hear it resolve first).
  divert: (state, ctx, locationId, steps) => {
    if (!regionReach(state).includes(locationId) || !state.window) return null;
    const free = !freeMoveUsed(state);
    const paid = costOf(state) > 0 ? inCause(steps, ruleCause("alep.exploring-middle-earth"), () => takeProgressOff(state, state.questStage, costOf(state), steps)) : state;
    const waiting = pushFrame({ ...paid, window: null }, { frame: "event", cardId: null, seat: state.activeSeat, peril: false, data: { kind: "resume", window: state.window, seat: state.activeSeat, passed: [] } }, steps);
    return arrive(waiting, locationId, ctx, state.firstPlayer, free);
  },
};
