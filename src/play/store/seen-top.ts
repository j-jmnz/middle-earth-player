// Rules: rr.encounter-deck, rr.search (data/rules/entries.json); ledger line 01060:A:1. The encounter deck's top card while a player knows it (docs/design-system-table.md, Piles; user request, 2026-12-26).
//
// "Look at the top card of the encounter deck" shows the card once and leaves it where it is. The table keeps which cards of the deck a look showed, and to which seats, so the pile can show its top
// card face up until the card leaves the deck or the deck is shuffled. It says nothing the player was not shown: the cards that lay under a card looked at stay a back, and a random result that
// rebuilt the deck drops them all. Not engine state and never in the save: it is folded from the states like the round's log (store.ts, keepIntent), so a reopened game knows the same cards. Pure.
import type { CardInstance, ScenarioState } from "../../rules/core/state.ts";

/** The cards of the encounter deck a look showed, by id, each with the seats that looked. */
export type SeenCards = ReadonlyMap<string, readonly number[]>;

export const NONE_SEEN: SeenCards = new Map();

/** What the players know of the encounter deck after one more change of the table. The same object while nothing changed. */
export function nextSeen(seen: SeenCards, before: ScenarioState, after: ScenarioState): SeenCards {
  const window = after.window?.kind === "look" && after.window !== before.window ? after.window : null;
  if (seen.size === 0 && !window) return seen;
  // Every shuffle moves the seed cursor and writes the deck anew (rules/interpret/verbs.ts, shuffleEncounterDeck). A random discard from a hand moves the cursor alone, and hides nothing.
  const shuffled = after.seedCursor !== before.seedCursor && after.encounterDeck !== before.encounterDeck;
  const next = new Map(shuffled ? [] : [...seen].filter(([id]) => after.cards[id]?.zone === "encounterDeck"));
  // A look also shows a shadow card, a player's own deck or another deck: only the encounter deck's cards count.
  const shown = window ? window.cardIds.filter((id) => after.cards[id]?.zone === "encounterDeck" && !next.get(id)?.includes(window.seat)) : [];
  if (shown.length === 0 && next.size === seen.size) return seen;
  for (const id of shown) next.set(id, [...(next.get(id) ?? []), window?.seat ?? 0]);
  return next.size === 0 ? NONE_SEEN : next;
}

/**
 * The encounter deck's top card when this device's player knows it, else null. In local play every seat is the one player's. At an online table (`mySeat`) only the seat that looked knows it, and a
 * spectator never does.
 */
export function seenTop(state: { game: ScenarioState; seen: SeenCards; mySeat: number | null; spectating: boolean }): CardInstance | null {
  const id = state.game.encounterDeck[0];
  const seats = id === undefined ? undefined : state.seen.get(id);
  if (id === undefined || !seats || state.spectating || (state.mySeat != null && !seats.includes(state.mySeat))) return null;
  return state.game.cards[id] ?? null;
}
