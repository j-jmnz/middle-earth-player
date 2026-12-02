// Rules: mec108.captured-deck, mec108.captured-cards, mec108.capture-x, rr.search, rr.then, rr.first-player (data/rules/entries.json); ledger lines 904102:A:1, 904103:A:2, 904104:A:2, 904107:A:1, 904107:A:2, 904108:A:2, 904108:A:3.
//
// What the Escape from Mount Gram Nightmare deck adds to the captured cards: the heroes of every captured deck taken under Jailor Gornákh, a random card rescued from under a card by an Action (with the threat its cost raises), random cards of a hand captured
// under a quest card, the enemy or the source, and the cards a rescue put into hands discarded unless they are Items.
import type { Instruction } from "../../../catalog/boundary.ts";

import { currentCause, ruleCause, UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { raiseThreat } from "../../core/keywords.ts";
import { modifiedStat } from "../../core/modified-stat.ts";
import { printedOf } from "../../core/printed.ts";
import { nextUint, shuffleIds } from "../../core/seed.ts";
import { livingSeats, updateCard, type ScenarioState } from "../../core/state.ts";
import { moveCard } from "../../core/zones.ts";
import { seatsAtStage } from "../breaking/areas.ts";
import { frameScope, resolveAmount } from "../../interpret/amounts.ts";
import { askTarget } from "../../windows/choices.ts";
import { effectData } from "../encounter/moves.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { Focus } from "../index.ts";
import { currentSideQuest } from "../wilderland/night-quest.ts";
import { announceCaptured, captureCard, capturedDeck, capturedUnder, isCapturedHero, setCapturedDeck } from "./pile.ts";
import { rescueCards } from "./rescue.ts";

type Verb<Name extends Instruction["verb"]> = Extract<Instruction, { verb: Name }>;

// CaptureHeroesFromDeck: each player, the first player first, takes every hero out of their captured deck and captures it underneath the source; the deck is shuffled after the search (rr.search).
export function captureHeroesFromDeck(state: ScenarioState, focus: Focus): ScenarioState {
  const host = focus.sourceId;
  if (!host || !state.cards[host]) return state;
  const first = livingSeats(state).indexOf(state.firstPlayer);
  const seats = first < 0 ? livingSeats(state) : [...livingSeats(state).slice(first), ...livingSeats(state).slice(0, first)];
  let next = state;
  for (const seat of seats) {
    const deck = capturedDeck(next, seat);
    const heroes = deck.filter((id) => isCapturedHero(next, id));
    if (heroes.length === 0) continue;
    next = heroes.reduce((current, id) => captureCard(current, id, host), next);
    const shuffled = shuffleIds(capturedDeck(next, seat).filter((id) => !heroes.includes(id)), next.seed, next.seedCursor);
    next = setCapturedDeck({ ...next, seedCursor: shuffled.cursor }, seat, shuffled.ids);
  }
  return next;
}

// RescueRandomUnder: one card under the source, chosen with the game's seed, is rescued; each player then raises their threat by its printed cost (`raiseByCost`, 0 for a hero or a card with no cost). With nothing under the source nothing happens.
export function rescueRandomUnder(state: ScenarioState, instruction: Verb<"RescueRandomUnder">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const host = focus.sourceId;
  const under = host ? capturedUnder(state, host) : [];
  if (!host || under.length === 0) return state;
  const chosen = under[nextUint(state.seed, state.seedCursor) % under.length];
  if (!chosen) return state;
  const cost = printedOf(ctx.cards, state.cards[chosen]?.code ?? "").cost ?? 0;
  let next = rescueCards({ ...state, seedCursor: state.seedCursor + 1 }, host, [chosen]);
  // "Each player": the players sharing the staging area the card lies in while the areas are separate (mec108.create-staging-area).
  if (instruction.raiseByCost && cost > 0) for (const seat of seatsAtStage(next, host, focus.seat)) next = raiseThreat(next, seat, cost, steps, ruleCause("mec108.captured-cards"));
  return next;
}

// The card CaptureFromHand puts the cards under: the source, the current quest card of the actor's area (the side quest that is current, else the stage the actor's area is at), or the attacking enemy.
function hostOf(state: ScenarioState, under: Verb<"CaptureFromHand">["under"], focus: Focus): string | null {
  if (under === "self") return focus.sourceId;
  if (under === "attacker") return state.pendingAttack?.enemyId ?? null;
  return currentSideQuest(state) ?? state.seats[focus.seat]?.stage ?? state.questStage;
}

// CaptureFromHand: the actor captures `amount` random cards of their hand (fewer when the hand is smaller, with the game's seed). A capture under a card other than the source is announced once (`cardCaptured`).
export function captureFromHand(state: ScenarioState, instruction: Verb<"CaptureFromHand">, focus: Focus, ctx: ReduceContext): ScenarioState {
  const host = hostOf(state, instruction.under, focus);
  const seat = state.seats[focus.seat];
  if (!host || !state.cards[host] || !seat) return state;
  const amount = resolveAmount(state, instruction.amount, frameScope(state, focus.seat, focus.sourceId), ctx);
  const hand = [...seat.hand];
  let cursor = state.seedCursor;
  let next = state;
  let taken = 0;
  while (taken < amount && hand.length > 0) {
    const [id] = hand.splice(nextUint(state.seed, cursor) % hand.length, 1);
    cursor += 1;
    if (id) next = updateCard(captureCard(next, id, host), id, { face: "down" });
    taken += 1;
  }
  next = { ...next, seedCursor: cursor };
  return taken > 0 && instruction.under !== "self" ? announceCaptured(next) : next;
}

// DiscardRescuedExceptItems: the cards the last rescue returned go to their owners' discard piles unless they are Item attachments; a hero it put into play is discarded too (904108:A:3, the card's own text wins over the rescue rule).
export function discardRescuedExceptItems(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  let next = state;
  for (const id of state.rescuedAll ?? state.rescued ?? []) {
    const card = next.cards[id];
    // The seat whose hand holds it, or whose heroes hold it, is its owner now (a rescued card keeps no captured owner).
    const owner = card?.zone === "heroes" ? (card.owner ?? card.controller ?? -1) : next.seats.findIndex((seat) => seat.hand.includes(id));
    if (!card || (card.zone !== "hand" && card.zone !== "heroes") || owner < 0) continue;
    const printed = printedOf(ctx.cards, card.code);
    if (printed.type === "attachment" && printed.traits.includes("Item")) continue;
    next = updateCard(moveCard(next, id, { zone: "discard", seat: owner }), id, { face: "up" });
  }
  return next;
}

// CaptureLowestThreatHero: the actor's heroes in play with the lowest threat cost as it stands now (not the printed one: rr.printed); one is captured under the source, the actor choosing among those that tie (asked, or the first when nothing can ask).
export function captureLowestThreatHero(state: ScenarioState, instruction: Verb<"CaptureLowestThreatHero">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const host = focus.sourceId;
  const heroes = (state.seats[focus.seat]?.heroes ?? []).filter((id) => state.cards[id]?.zone === "heroes");
  if (!host || !state.cards[host] || heroes.length === 0) return state;
  const cost = (id: string): number => {
    const card = state.cards[id];
    return card ? modifiedStat(state, card, "threat", ctx.cards) : 0;
  };
  const lowest = Math.min(...heroes.map(cost));
  const tied = heroes.filter((id) => cost(id) === lowest);
  const chosen = focus.chosen != null && tied.includes(focus.chosen) ? focus.chosen : tied.length === 1 || !effectData(state) ? tied[0] : undefined;
  if (chosen == null) return askTarget(state, { instruction, seat: focus.seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, tied);
  return captureCard(state, chosen, host);
}

// RescueUnder: every card under the source is rescued at once.
export function rescueUnder(state: ScenarioState, focus: Focus): ScenarioState {
  return focus.sourceId ? rescueCards(state, focus.sourceId, capturedUnder(state, focus.sourceId)) : state;
}
