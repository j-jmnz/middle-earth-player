// A discard of several cards from the top of a deck, one card at a time: a Response to a card discarded from a deck (Dwarf Pipe,
// Hidden Cache, Ered Luin Miner) is used right after its card, before the next card is discarded (docs/scenarios/haradrim/the-mumakil.md,
// Readings). The discard is split only while a card in the game hears such a discard: with none, the cards go at once.
import type { ReduceContext } from "../../engine/reduce.ts";
import { gameReads } from "../../core/game-reads.ts";
import { isPlayerCardEffect } from "../../core/keyword-flags.ts";
import type { DeckDiscard, GameEvent, ScenarioState } from "../../core/state.ts";
import { moveCard } from "../../core/zones.ts";
import { canAnnounce } from "../../windows/events.ts";
import { queueEvent } from "../../windows/queue.ts";
import { announceTopDiscard } from "./pressure.ts";

/**
 * Whether a discard of `amount` cards from the top of the seat's deck goes one card at a time: a player card's effect or cost
 * (`sourceId`), while a card in the game hears a card discarded from a deck. An encounter card's discard goes at once.
 */
export function discardsOneAtATime(state: ScenarioState, seat: number, amount: number, sourceId: string | null, ctx: ReduceContext): boolean {
  if (amount <= 1 || (state.seats[seat]?.deck.length ?? 0) <= 1 || state.deckDiscard) return false;
  return sourceId != null && isPlayerCardEffect(state, ctx.cards, sourceId) && gameReads(state, ctx, '"trigger":"discardedFromDeck"');
}

/** The top card of the seat's deck goes to the discard pile, announced: `first` puts its event before the events that wait. */
export function discardTopCard(state: ScenarioState, seat: number, first = false): { state: ScenarioState; id: string | null } {
  const id = state.seats[seat]?.deck[0];
  if (!id) return { state, id: null };
  const moved = moveCard(state, id, { zone: "discard", seat });
  const event: GameEvent = { trigger: "discardedFromDeck", seat, cardId: id };
  return { state: first ? { ...moved, pendingEvents: [event, ...(moved.pendingEvents ?? [])] } : queueEvent(moved, event), id };
}

/** The first card of a discard that goes one card at a time; settle discards the rest (`continueDeckDiscard`). */
export function beginDeckDiscard(state: ScenarioState, seat: number, amount: number, rest: Pick<DeckDiscard, "under" | "finish">): ScenarioState {
  const first = discardTopCard(state, seat);
  return { ...first.state, deckDiscard: { seat, left: amount - 1, ids: first.id ? [first.id] : [], ...rest } };
}

/**
 * The next card of a discard that goes one card at a time, once the card before it is answered: its event is announced, no window
 * that holds events is open, and the frame the discard began under is on top of the stack again. The card's event goes before the
 * events that wait, so a cost is paid in full before "after an ability is triggered" is heard. `finish` ends it (the verb's count
 * and X); a discard whose frame left the stack ends where it is.
 */
export function continueDeckDiscard(state: ScenarioState, ctx: ReduceContext, finish: (state: ScenarioState, pending: DeckDiscard) => ScenarioState): ScenarioState {
  const pending = state.deckDiscard;
  if (!pending) return state;
  const top = state.stack.at(-1)?.id ?? null;
  // A cost is paid before its effect's frame is pushed: the first settle after it reads the frame (none for a cost paid as a card is played).
  if (pending.under === undefined) return { ...state, deckDiscard: { ...pending, under: top } };
  const { deckDiscard: _done, ...rest } = state;
  if (pending.under !== null && !state.stack.some((frame) => frame.id === pending.under)) return rest;
  const waits = state.pendingEvents?.some((event) => event.trigger === "discardedFromDeck" && event.cardId != null && pending.ids.includes(event.cardId)) === true;
  if (waits || top !== pending.under || !canAnnounce(state)) return state;
  if (pending.left > 0) {
    const next = discardTopCard(state, pending.seat, true);
    if (next.id) return { ...next.state, deckDiscard: { ...pending, left: pending.left - 1, ids: [...pending.ids, next.id] } };
  }
  return pending.finish ? finish(rest, pending) : announceTopDiscard(rest, pending.seat, pending.ids.length, ctx);
}
