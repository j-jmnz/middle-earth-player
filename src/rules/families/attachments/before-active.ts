// Rules: rr.step-3-4, rr.active-location, rr.explored, rr.first-player (data/rules/entries.json); ledger lines 08052:A:3, 310103:A:1.
//
// "Progress must be placed on X before it can be placed on the active location" (Grim Foothills, Sandbank): while X is in the staging area it holds
// `progressBeforeActive`, and progress headed for an active location goes on it first, whether a quest or a card effect places it. With no active
// location the line bars nothing: the progress goes on the quest (docs/scenarios/the-ring-maker/the-three-trials.md).
import type { Instruction, InstructionOf } from "../../../catalog/boundary.ts";

import { currentCause, ruleCause } from "../../core/cause.ts";
import { destroyCard } from "../../core/destroy.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { PrintedCard } from "../../core/printed.ts";
import { flagged, type ScenarioState, updateCard } from "../../core/state.ts";
import { pushEffectFrame } from "../../interpret/effect-frames.ts";
import { placeProgress } from "../../interpret/effect-verbs.ts";
import type { Focus } from "../../interpret/family-manifest.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { restricted } from "../../interpret/restrictions.ts";
import { placeQuestProgress, questPointsOf } from "../../quest/quest.ts";
import { afterProgress } from "../../quest/stage-reveal.ts";
import { askTarget } from "../../windows/choices.ts";
import { topFrame } from "../../windows/windows.ts";
import { queueFront } from "../eorl/isen/queue.ts";
import { notePlaced, progressRoom } from "../south/locations.ts";

type Cards = ReadonlyMap<string, PrintedCard>;

/** The locations in the staging area that must take the progress first and can take some now, the fuller first. */
function firstTakers(state: ScenarioState, cards: Cards): string[] {
  return state.staging
    .filter((id) => flagged(state, id, "progressBeforeActive") && progressRoom(state, id, cards) > 0)
    .sort((left, right) => (state.cards[right]?.progress ?? 0) - (state.cards[left]?.progress ?? 0));
}

/** Whether the order of two of them changes what the table holds: the progress does not fill both, and they differ in the card, its progress or its attachments. */
function orderMatters(state: ScenarioState, ids: readonly string[], amount: number, cards: Cards): boolean {
  if (ids.length < 2 || amount >= ids.reduce((sum, id) => sum + progressRoom(state, id, cards), 0)) return false;
  const holds = (id: string): string => `${state.cards[id]?.code ?? ""}:${state.cards[id]?.progress ?? 0}:${(state.cards[id]?.attachments ?? []).map((other) => state.cards[other]?.code ?? "").sort().join()}`;
  return new Set(ids.map(holds)).size > 1;
}

/** Up to `amount` progress on one of them; a full one is explored (rr.explored). Returns how much it took. */
function placeOnOne(state: ScenarioState, id: string, amount: number, cards: Cards, steps: EngineStep[]): { state: ScenarioState; placed: number } {
  const location = state.cards[id];
  const placed = location ? Math.min(amount, progressRoom(state, id, cards)) : 0;
  if (!location || placed <= 0) return { state, placed: 0 };
  let next = notePlaced(updateCard(state, id, { progress: location.progress + placed }), id, placed, cards);
  steps.push({ kind: "progress", targetId: id, amount: placed, cause: ruleCause("rr.step-3-4") });
  const points = questPointsOf(next, location, cards);
  if (points != null && location.progress + placed >= points) next = destroyCard(next, id, cards, steps, true);
  return { state: next, placed };
}

/** Progress headed for an active location goes on each of them first. Returns the progress left. Where the order of two matters the first player chooses (PlaceBeforeActive, queued here): nothing is left for the caller, and the verb places the rest on `rest`. */
export function placeBeforeActive(state: ScenarioState, amount: number, cards: Cards, steps: EngineStep[], rest: "quest" | "location" = "quest"): { state: ScenarioState; remaining: number } {
  if (!state.activeLocation || state.modifiers.length === 0) return { state, remaining: amount };
  const ids = firstTakers(state, cards);
  if (orderMatters(state, ids, amount, cards)) {
    const inEffect = topFrame(state)?.data?.kind === "effect";
    const ask: Instruction = { verb: "PlaceBeforeActive", amount, rest: rest === "location" ? "location" : inEffect ? "quest" : "questing" };
    const asked = inEffect
      ? queueFront(state, state.firstPlayer, [ask], steps)
      : pushEffectFrame(state, { frame: "whenRevealed", sourceId: ids[0] ?? "none", actor: state.firstPlayer, peril: false, effectId: "place-before-active", instructions: [ask], cancel: null, blockCancel: null }, steps);
    return { state: asked, remaining: 0 };
  }
  let next = state;
  let remaining = amount;
  for (const id of ids) {
    const placed = placeOnOne(next, id, remaining, cards, steps);
    next = placed.state;
    remaining -= placed.placed;
  }
  return { state: next, remaining };
}

/** PlaceBeforeActive: the first player names the location that takes the progress first; what it leaves goes on to the others and then where it was headed. */
export function chooseFirstTaker(state: ScenarioState, instruction: InstructionOf<"PlaceBeforeActive">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const amount = typeof instruction.amount === "number" ? instruction.amount : 0;
  if (!focus.chosen) {
    return askTarget(state, { instruction, seat: state.firstPlayer, chosen: null, cause: currentCause(steps, ruleCause("rr.first-player")) }, firstTakers(state, ctx.cards));
  }
  const first = placeOnOne(state, focus.chosen, amount, ctx.cards, steps);
  const left = amount - first.placed;
  if (left <= 0) return first.state;
  if (instruction.rest === "location") return first.state.activeLocation ? placeProgress(first.state, first.state.activeLocation, left, ctx, steps) : first.state;
  const before = steps.length;
  const placed = placeQuestProgress(first.state, left, ctx.cards, steps, (current) => !restricted(current, ctx, "advance").length, instruction.rest === "questing");
  return afterProgress(placed, before, ctx, steps);
}
