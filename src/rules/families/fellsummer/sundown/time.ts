// Rules: rr.forced, rr.the-word-choose (data/rules/entries.json); ledger lines 307065:A:2, 307065:B:1, 307066:A:1, 307066:B:1, 307074:A:1. The Time objective of Sundown on the Shire: two cards of two sides each (Morning and Midday, Sunset and Night), one in
// play in the staging area, and the Fowl effects of the Chickens that its sides trigger.
import type { Instruction } from "../../../../catalog/boundary.ts";

import type { EngineStep } from "../../../core/intents.ts";
import { printedOf } from "../../../core/printed.ts";
import { updateCard, type ScenarioState } from "../../../core/state.ts";
import { pushCardEffects } from "../../../interpret/effect-frames.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { effectsOfCard } from "../../misc/text.ts";
import { resolveEach } from "../../ring-maker/scour.ts";
import { flipCard } from "../../sidequests/contract.ts";
import type { Focus } from "../../index.ts";

export const MORNING_CARD = "307065";
export const SUNSET_CARD = "307066";

/** The face of the Time objective in the staging area: "morning" (307065 side A), "midday" (side B), "sunset" (307066 side A), "night" (side B), or null when none is in play. A later one (Sunset) wins while both lie there. */
export function timeOfSundown(state: ScenarioState): "morning" | "midday" | "sunset" | "night" | null {
  const staged = state.staging.map((id) => state.cards[id]);
  const sunset = staged.find((card) => card?.code === SUNSET_CARD);
  if (sunset) return sunset.face === "B" ? "night" : "sunset";
  const morning = staged.find((card) => card?.code === MORNING_CARD);
  return morning ? (morning.face === "B" ? "midday" : "morning") : null;
}

/** The Time objective card in play, the latest one. */
function timeCard(state: ScenarioState): string | undefined {
  return state.staging.find((id) => state.cards[id]?.code === SUNSET_CARD) ?? state.staging.find((id) => state.cards[id]?.code === MORNING_CARD);
}

/** SundownFlipTime (307099:A:1): the Time objective flips, with `tokens` resource tokens on it. */
export function flipTime(state: ScenarioState, instruction: Extract<Instruction, { verb: "SundownFlipTime" }>): ScenarioState {
  const id = timeCard(state);
  if (!id) return state;
  const flipped = flipCard(state, id);
  return instruction.tokens ? updateCard(flipped, id, { resources: (flipped.cards[id]?.resources ?? 0) + instruction.tokens }) : flipped;
}

/** SundownTriggerTime (307074:A:1): the end-of-round Forced record of the Time objective's side, as at the end of the round. The record's own `faceUp` condition picks the side. */
export function triggerTime(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const id = timeCard(state);
  const card = id ? state.cards[id] : undefined;
  if (!id || !card) return state;
  const effects = effectsOfCard(state, ctx, card).filter((effect) => effect.trigger === "endOfRound");
  return pushCardEffects(state, "forced", id, state.firstPlayer, false, effects, ctx, steps);
}

/** SundownTriggerFowl: each Chicken in play with a Fowl effect resolves it, its controller acting (307065:A:2). */
export function triggerFowl(state: ScenarioState, instruction: Extract<Instruction, { verb: "SundownTriggerFowl" }>, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const effects = (current: ScenarioState, id: string) => {
    const card = current.cards[id];
    return card ? effectsOfCard(current, ctx, card).filter((effect) => effect.trigger === "fowl") : [];
  };
  const inPlayNow = (current: ScenarioState, id: string): boolean => {
    const card = current.cards[id];
    return card != null && (card.zone === "play" || card.zone === "attached") && printedOf(ctx.cards, card.code).type === "objective" && effects(current, id).length > 0;
  };
  const all = Object.values(state.cards)
    .filter((card) => inPlayNow(state, card.id))
    .sort((left, right) => left.enteredPlay - right.enteredPlay || (left.id < right.id ? -1 : 1))
    .map((card) => card.id);
  const left = (instruction.remaining ?? all).filter((id) => inPlayNow(state, id));
  return resolveEach(state, left, { instruction: (rest) => ({ ...instruction, remaining: [...rest] }), effects, actor: (current, id) => current.cards[id]?.controller ?? current.firstPlayer, fallbackId: "fowl" }, focus, ctx, steps);
}
