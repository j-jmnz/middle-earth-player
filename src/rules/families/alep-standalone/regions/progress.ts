// Rules: alep.exploring-middle-earth, rr.step-3-4, rr.explored (data/rules/entries.json). The locations on the group's current region are "considered to be active": they do not contribute their Threat, and the progress from questing goes on them, "distributed in any way", before it goes on the current
// quest. With 2 or more of them that can take progress and not enough progress to fill them all, the first player divides it (`recommended`, as the first player divides it between Fisherman's Dock and the other location, families/smaug/split.ts); a full location is explored at once.
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { currentCause, ruleCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { hasQuestPoints, printedOf, type PrintedCard } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { frameScope, resolveAmount } from "../../../interpret/amounts.ts";
import { restricted } from "../../../interpret/restrictions.ts";
import { pushEffectFrame } from "../../../interpret/effect-frames.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { putOnStage, questPointsOf } from "../../../quest/quest.ts";
import { afterProgress } from "../../../quest/stage-reveal.ts";
import { openBranch } from "../../../windows/choices.ts";
import { placeOn, progressRoom } from "../../south/locations.ts";
import type { Focus } from "../../index.ts";
import { onCurrentRegion } from "./place.ts";

type Cards = ReadonlyMap<string, PrintedCard>;

/** Whether the card is a location lying on the group's current region: an active location of the map, which adds no Threat to the staging area. */
export function regionActive(state: ScenarioState, id: string, cards: Cards): boolean {
  return state.regions != null && onCurrentRegion(state, id) && printedOf(cards, state.cards[id]?.code ?? "").type === "location";
}

/** The locations on the current region that can take progress now, in the order of the staging area, with the room each has. */
function takers(state: ScenarioState, cards: Cards): { ids: string[]; rooms: number[] } {
  const ids = state.staging.filter((id) => regionActive(state, id, cards) && hasQuestPoints(printedOf(cards, state.cards[id]?.code ?? "")) && progressRoom(state, id, cards) > 0);
  return { ids, rooms: ids.map((id) => progressRoom(state, id, cards)) };
}

/** The progress of a quest handed to the first player to divide among the locations on the region: the state with the question pushed as a frame and nothing left over, or null when it is placed as usual (fewer than 2 locations, or enough progress to fill them all). */
export function askRegionSplit(state: ScenarioState, amount: number, cards: Cards, steps: EngineStep[]): { state: ScenarioState; remaining: number } | null {
  if (amount <= 0 || !state.regions) return null;
  const { ids, rooms } = takers(state, cards);
  if (ids.length < 2 || amount >= rooms.reduce((sum, room) => sum + room, 0)) return null;
  const asked = pushEffectFrame(state, { frame: "whenRevealed", sourceId: ids[0] ?? "none", actor: state.firstPlayer, peril: false, effectId: "region-split", instructions: [{ verb: "SplitRegionProgress", amount }], cancel: null, blockCancel: null }, steps);
  return { state: asked, remaining: 0 };
}

/** SplitRegionProgress: the first player chooses the share of each location but the last in turn; the last takes the rest. Each answer runs the verb again with the shares chosen so far. */
export function splitRegionProgress(state: ScenarioState, instruction: InstructionOf<"SplitRegionProgress">, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const { ids, rooms } = takers(state, ctx.cards);
  const shares = instruction.shares ?? [];
  const left = instruction.amount - shares.reduce((sum, share) => sum + share, 0);
  if (shares.length >= ids.length - 1) {
    const before = steps.length;
    const all = [...shares, left];
    const placed = ids.reduce((next, id, at) => placeOn(next, id, Math.min(all[at] ?? 0, rooms[at] ?? 0), ctx.cards, steps), state);
    return afterProgress(placed, before, ctx, steps);
  }
  const at = shares.length;
  const later = rooms.slice(at + 1).reduce((sum, room) => sum + room, 0);
  const [low, high] = [Math.max(0, left - later), Math.min(rooms[at] ?? 0, left)];
  if (low >= high) return splitRegionProgress(state, { ...instruction, shares: [...shares, Math.max(0, Math.min(low, high))] }, ctx, steps);
  const options = Array.from({ length: high - low + 1 }, (_, step) => ({ id: `split:${ids[at]}:${low + step}`, instructions: [{ verb: "SplitRegionProgress" as const, amount: instruction.amount, shares: [...shares, low + step] }] }));
  return openBranch(state, { instruction: { verb: "Choose", who: "firstPlayer", options }, seat: state.firstPlayer, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, 0, ctx);
}


/** MainQuestProgress: the main quest card takes the progress straight, whatever the active locations on the region (501038:A:2). */
export function mainQuestProgress(state: ScenarioState, instruction: InstructionOf<"MainQuestProgress">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const stageId = state.questStage;
  const stage = stageId ? state.cards[stageId] : undefined;
  const amount = resolveAmount(state, instruction.amount, frameScope(state, focus.seat, focus.sourceId), ctx);
  if (!stageId || !stage || state.stageCleared || amount <= 0) return state;
  const before = steps.length;
  const placed = putOnStage(state, stageId, amount, questPointsOf(state, stage, ctx.cards), ctx.cards, steps, (current) => !restricted(current, ctx, "advance").length, ruleCause("alep.exploring-middle-earth"), { counted: false, reduced: false });
  return afterProgress(placed, before, ctx, steps);
}
