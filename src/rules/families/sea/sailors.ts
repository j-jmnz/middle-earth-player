// Rules: dcce.sailing-tests, rr.forced, rr.after (data/rules/entries.json); ledger line 904610:A:2 (Raging Squall, Nightmare). A Sailing test discards the cards it looked at once the first player has answered; a card that says "After ~ is discarded from the
// encounter deck during a Sailing test" hears `discardedInSailing` for itself, and "each character committed to that test" is the list the test kept. Both are kept only in a game whose cards hear the trigger, so every other game's state is unchanged.
import type { Instruction } from "../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { frameScope, resolveAmount } from "../../interpret/amounts.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { placeDamage } from "../../core/keywords.ts";
import type { ScenarioState } from "../../core/state.ts";
import { inPlay } from "../../core/state.ts";
import { queueEvent } from "../../windows/queue.ts";
import { effectsOf } from "../../windows/listen.ts";
import type { Focus } from "../index.ts";

const hearsIt = (ctx: ReduceContext, code: string): boolean => effectsOf(ctx, code).some((effect) => effect.trigger === "discardedInSailing");

/** The test opens: the characters it commits are kept, when some card of the game hears the trigger (the encounter cards of the box are in the deck, its discard pile or set aside, so the list of records answers). */
export function noteSailors(state: ScenarioState, ids: readonly string[], ctx: ReduceContext): ScenarioState {
  if (!state.sea || !ctx.effects.some((effect) => effect.trigger === "discardedInSailing")) return state;
  return { ...state, sea: { ...state.sea, sailed: { committed: ids, discarded: [] } } };
}

/** The test discards the cards it looked at: they wait for the settle sweep to be announced. */
export function noteDiscarded(state: ScenarioState, discarded: readonly string[]): ScenarioState {
  const sailed = state.sea?.sailed;
  if (!state.sea || !sailed || discarded.length === 0) return state;
  return { ...state, sea: { ...state.sea, sailed: { ...sailed, discarded } } };
}

/** The settle sweep: each card the test discarded that hears `discardedInSailing` is announced about itself, in the order it lay in the deck. */
export function announceSailingDiscards(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  const sailed = state.sea?.sailed;
  if (!state.sea || !sailed || sailed.discarded.length === 0) return state;
  let next: ScenarioState = { ...state, sea: { ...state.sea, sailed: { ...sailed, discarded: [] } } };
  for (const id of sailed.discarded) {
    const card = next.cards[id];
    if (card && card.zone === "encounterDiscard" && hearsIt(ctx, card.code)) next = queueEvent(next, { trigger: "discardedInSailing", seat: next.firstPlayer, subject: id });
  }
  return next;
}

/** DamageSailors: each character the last Sailing test committed that is still in play takes the damage, from the card whose effect it is (an encounter card, so no player card rule applies). */
export function damageSailors(state: ScenarioState, instruction: Extract<Instruction, { verb: "DamageSailors" }>, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const amount = resolveAmount(state, instruction.amount, frameScope(state, focus.seat, focus.sourceId), ctx);
  if (amount <= 0) return state;
  let next = state;
  for (const id of state.sea?.sailed?.committed ?? []) {
    const card = next.cards[id];
    if (card && inPlay(card.zone)) next = placeDamage(next, id, amount, ctx.cards, steps, "framework", currentCause(steps, UNATTRIBUTED));
  }
  return next;
}
