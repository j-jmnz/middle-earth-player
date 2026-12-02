// Rules: rr.attachment-cards, rr.drawing-cards, rr.reveal (data/rules/entries.json); ledger lines 01105:A:1 and 01105:A:2.
//
// Iron Shackles: an encounter card attached to the top of a player's deck, in play, controlled by nobody. "The next time a player would draw
// 1 or more cards from attached deck, discard Iron Shackles instead": the draw does not happen, and the card is discarded. The card is in
// the seat's `deckAttached` list; nothing else knows it is there.
import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import { updateCard, withSeat } from "../../core/state.ts";
import { moveCard, unhost } from "../../core/zones.ts";
import { reanimateCard } from "../angmar/reanimate/reanimate.ts";
import type { Focus } from "../index.ts";

// Daechanar's Curse (904507, The Dread Realm Nightmare): attached to a deck like Iron Shackles, it replaces the next draw by reanimating the cards the draw would give, and is discarded after.
const DAECHANAR_CURSE = "904507";

// AttachToDeck: the source card goes onto the first player's deck.
export function attachToDeck(state: ScenarioState, focus: Focus): ScenarioState {
  const id = focus.sourceId;
  const seat = state.seats[state.firstPlayer];
  if (!id || !state.cards[id] || !seat) return state;
  // A shadow card or a guard that is attached leaves the card it was dealt to or guarded: it has no host, and that card forgets it
  // (a guarded objective with Iron Shackles gone to the deck is free of encounters, rr.guarded).
  const moved = updateCard(unhost(moveCard(state, id, { zone: "attached" }), id), id, { face: "up", host: null });
  return withSeat(moved, state.firstPlayer, { ...seat, deckAttached: [...(seat.deckAttached ?? []), id] });
}

// The draw of `count` cards: replaced as a whole by discarding the oldest Iron Shackles on the seat's deck, if any (a draw of nothing is
// not a draw). Otherwise `drawOne` draws them one after the other (the caller has checked that the seat can draw).
export function drawCards(state: ScenarioState, seat: number, count: number, drawOne: (state: ScenarioState) => ScenarioState, steps?: EngineStep[]): ScenarioState {
  if (count <= 0) return state;
  const replaced = shackled(state, seat, count, steps);
  if (replaced) return replaced;
  let next = state;
  for (let draw = 0; draw < count; draw += 1) next = drawOne(next);
  return next;
}

// The state after Iron Shackles replaced a draw from this seat's deck, or null when none is attached to it.
export function shackled(state: ScenarioState, seat: number, count = 1, steps?: EngineStep[]): ScenarioState | null {
  const held = state.seats[seat]?.deckAttached;
  const id = held?.[0];
  const current = state.seats[seat];
  if (!held || !id || !current) return null;
  // The Curse needs a card to reanimate: an empty deck draws nothing, so it stays (904507:A:2).
  const curse = state.cards[id]?.code === DAECHANAR_CURSE;
  if (curse && (steps == null || current.deck.length === 0)) return null;
  let reanimated = state;
  if (curse && steps) for (const top of current.deck.slice(0, count)) reanimated = reanimateCard(reanimated, top, seat, "engaged", steps);
  const rest = held.slice(1);
  const kept = reanimated.seats[seat] ?? current;
  const { deckAttached: _old, ...bare } = kept;
  const unlisted = withSeat(reanimated, seat, rest.length > 0 ? { ...bare, deckAttached: rest } : bare);
  return updateCard(moveCard(unlisted, id, { zone: "encounterDiscard" }), id, { face: "up" });
}
