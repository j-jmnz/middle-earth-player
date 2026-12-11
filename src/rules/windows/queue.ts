// Rules: rr.timing-of-ability-resolution, rr.triggering-condition (data/rules/entries.json).
import type { GameEvent } from "./frame-types.ts";
import type { ScenarioState } from "../core/state.ts";

// Code that cannot offer responses itself (it has no effect list) records the event here. settle announces the queue
// once no window is open (events.ts).
export function queueEvent(state: ScenarioState, event: GameEvent): ScenarioState {
  return { ...state, pendingEvents: [...(state.pendingEvents ?? []), event] };
}

// The event a card discarded from a deck announces; `before` is the state before the card left the deck. A card that was not the top card (the bottom card, a copy searched out, a card picked from the deck) carries `notTop` (`discardedFromTop` is false then, Balin 304104).
export function deckDiscardEvent(before: ScenarioState, seat: number, cardId: string): GameEvent {
  return { trigger: "discardedFromDeck", seat, cardId, ...(before.seats[seat]?.deck[0] === cardId ? {} : { notTop: true as const }) };
}

// Every exit of a played event ends here: "After an event is played" is heard once the event's own effects are done
// (rr.forced, rr.response). The exits are the frame's end (canceled or not), an event with no Action to run, an event that
// goes on into an attack, an event that returns to its hand, and a Response event.
export function announceEventResolved(state: ScenarioState, seat: number, cardId: string): ScenarioState {
  return queueEvent(state, { trigger: "eventResolved", seat, cardId });
}
