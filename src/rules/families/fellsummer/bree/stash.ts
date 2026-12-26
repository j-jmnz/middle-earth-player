// Rules: rr.in-play-and-out-of-play, rr.first-player, rr.the-letter-x (data/rules/entries.json); ledger lines 308017:A:1, 308017:A:2. The cards Thieves in the Night takes from the players' hands lie faceup under it, out of play and still their owners'.
import { nextUint } from "../../../core/seed.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { printedOf, type PrintedCard } from "../../../core/printed.ts";
import { livingSeats, updateCard, type ScenarioState } from "../../../core/state.ts";
import { cardsUnder } from "../../../core/under.ts";
import { moveCard } from "../../../core/zones.ts";
import { heldInHand } from "../../ring-maker/hand.ts";

/** BreeStashRandom: each living player's random card of their hand, chosen with the game's seed, goes faceup under the source. */
export function stashRandom(state: ScenarioState, hostId: string | null, steps: EngineStep[]): ScenarioState {
  if (!hostId) return state;
  let next = state;
  for (const seat of livingSeats(state)) {
    const hand = (next.seats[seat]?.hand ?? []).filter((id) => !heldInHand(next, id));
    const id = hand.length === 0 ? undefined : hand[nextUint(next.seed, next.seedCursor) % hand.length];
    if (!id) continue;
    next = updateCard(moveCard({ ...next, seedCursor: next.seedCursor + 1 }, id, { zone: "under", locationId: hostId }), id, { face: "up", owner: next.cards[id]?.owner ?? seat });
    steps.push({ kind: "placeUnder", seat, hostId });
  }
  return next;
}

/** The highest printed cost among the cards under the host, one with no cost counting 0. */
export function stashCost(state: ScenarioState, hostId: string, cards: ReadonlyMap<string, PrintedCard>): number {
  return Math.max(0, ...cardsUnder(state, hostId).map((id) => printedOf(cards, state.cards[id]?.code ?? "").cost ?? 0));
}

/** The seat's cards under the host. */
export function stashedBy(state: ScenarioState, hostId: string, seat: number): string[] {
  return cardsUnder(state, hostId).filter((id) => state.cards[id]?.owner === seat);
}

/** BreeReturnStashed: the card goes back to its owner's hand. */
export function returnStashed(state: ScenarioState, id: string | undefined): ScenarioState {
  const card = id ? state.cards[id] : undefined;
  if (!id || !card || card.zone !== "under" || card.owner == null) return state;
  return updateCard(moveCard(state, id, { zone: "hand", seat: card.owner }), id, { owner: undefined });
}

/** BreeDiscardStash: every card left under the host goes to its owner's discard pile. */
export function discardStash(state: ScenarioState, hostId: string | null): ScenarioState {
  if (!hostId) return state;
  return cardsUnder(state, hostId).reduce((next, id) => {
    const owner = next.cards[id]?.owner;
    return owner == null ? next : updateCard(moveCard(next, id, { zone: "discard", seat: owner }), id, { face: "up", owner: undefined });
  }, state);
}
