// Rules: dcce.uncharted, rr.when, rr.forced, rr.the-letter-x, rr.first-player, rr.effects (data/rules/entries.json); ledger lines 904701:A:3, 904709:A:1, 904711:A:1, 904712:A:1 (The Fate of Númenor Nightmare). What the Nightmare cards of the Uncharted deck add: an interrupt of the
// travel to a location, a Lost Island flipped as if it were active, and characters removed from an attack or from the quest until the printed cost of a card they were told to look at or discard.
import type { Instruction } from "../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import { gameReads } from "../../core/game-reads.ts";
import type { EngineStep } from "../../core/intents.ts";
import { characters } from "../../combat/combat.ts";
import { refCard, frameScope } from "../../interpret/amounts.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { inPlay, updateCard } from "../../core/state.ts";
import { askTarget } from "../../windows/choices.ts";
import { fireForced } from "../../windows/triggers.ts";
import { pushFrame } from "../../windows/windows.ts";
import { queueEvent } from "../../windows/queue.ts";
import { effectsOf } from "../../windows/listen.ts";
import { effectData } from "../encounter/moves.ts";
import type { Focus } from "../index.ts";
import { queueFront } from "../play/refs.ts";
import { forgetCommitted } from "../costs/pay.ts";
import { makeActiveIn } from "../south/locations.ts";
import { isLostIsland } from "./pick.ts";

type Verb<Name extends Instruction["verb"]> = Extract<Instruction, { verb: Name }>;

/** The travel hook `divert` (quest/travel.ts): a Forced effect that hears `wouldTravel` for the location resolves in place of the travel (904701:A:3). Null with no such record in the game, or when none holds its condition. */
export function divertTravel(state: ScenarioState, ctx: ReduceContext, locationId: string, steps: EngineStep[]): ScenarioState | null {
  if (!state.window || !gameReads(state, ctx, '"trigger":"wouldTravel"')) return null;
  // The travel window waits under the Forced effects and comes back when they are done: the players choose a location again. The steps are kept only when a Forced effect fires.
  const tried: EngineStep[] = [];
  const waiting = pushFrame({ ...state, window: null }, { frame: "event", cardId: null, seat: state.activeSeat, peril: false, data: { kind: "resume", window: state.window, seat: state.activeSeat, passed: [] } }, tried);
  const next = fireForced(waiting, { trigger: "wouldTravel", seat: null, cardId: locationId }, ctx, tried);
  if (next === waiting) return null;
  steps.push(...tried);
  return next;
}

/** ScrambleUncharted `turnSubject` (904701:A:3): the location the players would travel to returns to the staging area on its Lost Island side (a Shrine flipped there by Calphon's Folly lies on its real side), bare of progress, before the Lost Islands are shuffled. */
export function turnSubjectBack(state: ScenarioState, focus: Focus, ctx: ReduceContext): ScenarioState {
  const id = refCard(state, "subject", frameScope(state, focus.seat, focus.sourceId));
  const card = id ? state.cards[id] : undefined;
  if (!id || !card || card.face !== "A" || !state.staging.includes(id) || !printedOf(ctx.cards, card.code).keywords.uncharted) return state;
  return updateCard(state, id, { face: "B", progress: 0 });
}

/** FlipUnchartedAsActive (904712:A:1): see the verb's schema entry. */
export function flipAsActive(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const id = refCard(state, "picked", frameScope(state, focus.seat, focus.sourceId));
  const card = id ? state.cards[id] : undefined;
  if (!id || !card || !isLostIsland(card, ctx)) return state;
  if (card.progress > 0) steps.push({ kind: "progress", targetId: id, amount: -card.progress, cause: currentCause(steps, UNATTRIBUTED) });
  const flipped = updateCard(state, id, { face: "A", progress: 0 });
  // Its real side has a Forced effect for being flipped over: it resolves as if the location were active.
  if (effectsOf(ctx, card.code).some((effect) => effect.timing === "forced" && effect.trigger === "flippedOver")) return queueEvent(flipped, { trigger: "flippedOver", seat: null, cardId: id, asActive: true });
  return state.activeLocation != null && state.activeLocation !== id ? makeActiveIn(flipped, id) : flipped;
}

/** The printed cost of a card, 0 for a card with none or an X cost (rr.the-letter-x). */
const printedCost = (state: ScenarioState, ctx: ReduceContext, id: string): number => printedOf(ctx.cards, state.cards[id]?.code ?? "").cost ?? 0;

/** LimitAttackersToPickedCost (904709:A:1): the first player removes attackers one at a time until the printed cost of the card looked at is all that is left. */
export function limitAttackers(state: ScenarioState, instruction: Verb<"LimitAttackersToPickedCost">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const strike = state.pendingStrike;
  const looked = effectData(state)?.picked?.at(-1);
  if (!strike || !looked || !state.cards[looked]) return state;
  const attacking = strike.attackerIds.filter((id) => inPlay(state.cards[id]?.zone ?? "removed"));
  if (attacking.length <= printedCost(state, ctx, looked)) return state;
  const chosen = focus.chosen && attacking.includes(focus.chosen) ? focus.chosen : undefined;
  if (!chosen) return effectData(state) ? askTarget(state, { instruction, seat: state.firstPlayer, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, attacking) : state;
  const removed: ScenarioState = { ...state, pendingStrike: { ...strike, attackerIds: strike.attackerIds.filter((id) => id !== chosen) } };
  return queueFront(removed, [{ instruction, seat: focus.seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }]);
}

/** RemoveCommittedToDiscardedCost (904711:A:1): the actor removes committed characters one at a time until the printed cost of the card just discarded from the bottom of his deck is all that is left. */
export function removeCommitted(state: ScenarioState, instruction: Verb<"RemoveCommittedToDiscardedCost">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const discarded = effectData(state)?.discarded;
  if (!discarded || !state.cards[discarded]) return state;
  const committed = characters(state, focus.seat, ctx.cards).filter((id) => state.cards[id]?.committed);
  if (committed.length <= printedCost(state, ctx, discarded)) return state;
  const chosen = focus.chosen && committed.includes(focus.chosen) ? focus.chosen : undefined;
  if (!chosen) return effectData(state) ? askTarget(state, { instruction, seat: focus.seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, committed) : state;
  const removed = forgetCommitted(updateCard(state, chosen, { committed: false }), chosen);
  return queueFront(removed, [{ instruction, seat: focus.seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }]);
}
