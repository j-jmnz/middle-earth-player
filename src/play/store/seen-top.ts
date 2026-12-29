// Rules: rr.encounter-deck, rr.search (data/rules/entries.json); ledger lines 01060:A:1, 02079:A:1, 04106:A:1. The cards on top of a deck that a player knows (docs/design-system-table.md, Piles; user
// requests, 2026-12-26 and 2026-12-29): the encounter deck's and each player deck's.
//
// A look shows cards of a deck once and leaves them there, often in an order the player chose. The table keeps which cards of a deck a player knows, and which seats know them, so the pile can show its
// top card face up, and its panel the known cards under it, until they leave the deck or the deck is shuffled. A card is known when an effect showed it (a look window, or a search that puts the cards
// back), when it came from a hand (to that hand's player) and when it went onto the deck in sight of all. It says nothing the player was not shown: the first card nobody was shown ends the known run.
// Not engine state and never in the save: it is folded from the states like the round's log (store.ts, keepIntent), so a reopened game knows the same cards. Pure.
import type { CardInstance, ScenarioState } from "../../rules/core/state.ts";
import { inPlay } from "../../rules/core/zones.ts";
import { topFrame } from "../../rules/windows/windows.ts";
import type { ListedDeck } from "./deck-contents.ts";

/** The cards in a deck that players know, by id, each with the seats that know it. */
export type SeenCards = ReadonlyMap<string, readonly number[]>;

export const NONE_SEEN: SeenCards = new Map();
const NO_IDS: readonly string[] = [];

// The decks a card is known in: the encounter deck, then each seat's.
const decksOf = (game: ScenarioState): readonly (readonly string[])[] => [game.encounterDeck, ...game.seats.map((seat) => seat.deck)];

// The cards the running effect looked at (frame-types.ts, `looked`).
function lookedBy(game: ScenarioState): readonly string[] {
  const data = topFrame(game)?.data;
  return data?.kind === "effect" ? (data.looked ?? NO_IDS) : NO_IDS;
}

// The seats that saw a card go onto a deck: the player whose hand held it, every seat for one that lay faceup in play or in a discard pile, and no one for any other.
function witnesses(before: ScenarioState, id: string): readonly number[] {
  const card = before.cards[id];
  if (card?.zone === "hand") return before.seats.flatMap((seat, at) => (seat.hand.includes(id) ? [at] : []));
  const open = card != null && card.face !== "down" && (inPlay(card.zone) || card.zone === "discard" || card.zone === "encounterDiscard");
  return open ? before.seats.map((_, at) => at) : [];
}

/** What the players know of the decks after one more change of the table. The same object while nothing changed. */
export function nextSeen(seen: SeenCards, before: ScenarioState, after: ScenarioState): SeenCards {
  const was = decksOf(before);
  const decks = decksOf(after);
  const window = after.window !== before.window ? after.window : null;
  const looks = window?.kind === "look" || window?.kind === "choose";
  if (seen.size === 0 && !looks && decks.every((deck, at) => deck === was[at])) return seen;
  const next = new Map<string, readonly number[]>();
  const learn = (id: string, seats: readonly number[]) => {
    const known = next.get(id) ?? [];
    const more = seats.filter((seat) => !known.includes(seat));
    if (more.length > 0) next.set(id, [...known, ...more]);
  };
  decks.forEach((deck, at) => {
    const moved = deck !== was[at];
    // Every shuffle moves the seed cursor and writes the deck anew (rules/interpret/verbs.ts, shuffleEncounterDeck; rules/families/deck/moves.ts, shuffleSeatDeck). A random discard from a hand moves
    // the cursor alone, and hides nothing.
    if (moved && after.seedCursor !== before.seedCursor) return;
    const held = moved ? new Set(was[at]) : null;
    for (const id of deck) {
      const seats = seen.get(id);
      if (seats) next.set(id, seats);
      if (held && !held.has(id)) learn(id, witnesses(before, id));
    }
  });
  // A look also shows a shadow card or a card of a second deck: only the cards of these decks count.
  if (window?.kind === "look") {
    const inDeck = new Set(decks.flat());
    for (const id of window.cardIds) if (inDeck.has(id)) learn(id, [window.seat]);
  }
  // A search of the top of a player's deck opens no look: its choice shows the cards, and the player then puts back the ones not taken (Galadriel, 142003:A:2).
  if (window?.kind === "choose") {
    const earlier = lookedBy(before);
    for (const id of lookedBy(after)) if (!earlier.includes(id) && after.cards[id]?.zone === "deck") learn(id, [window.seat]);
  }
  const same = next.size === seen.size && [...next].every(([id, seats]) => seen.get(id) === seats);
  return same ? seen : next.size === 0 ? NONE_SEEN : next;
}

/** What the table's state says of who knows a card. */
export type KnownState = { game: ScenarioState; seen: SeenCards; mySeat: number | null; spectating: boolean; faceUpDecks: readonly number[] };

const deckIds = (state: KnownState, deck: ListedDeck, seat: number): readonly string[] => (deck === "encounterDeck" ? state.game.encounterDeck : (state.game.seats[seat]?.deck ?? NO_IDS));

// Whether this device's player knows a card of a deck. In local play every seat is the one player's. At an online table (`mySeat`) only a seat that was shown the card knows it, and a spectator never
// does.
function knows(state: KnownState, id: string): boolean {
  const seats = state.seen.get(id);
  return seats != null && !state.spectating && (state.mySeat == null || seats.includes(state.mySeat));
}

/**
 * The cards this device's player knows from the top of a deck down (the encounter deck, or the player deck of `seat`), up to the first one they do not. A deck played with its top card faceup
 * (`faceUpDecks`; Gandalf, 142002:A:1) shows that card to everyone.
 */
export function knownCards(state: KnownState, deck: ListedDeck, seat: number): readonly string[] {
  const ids = deckIds(state, deck, seat);
  const faceUp = deck === "deck" && state.faceUpDecks.includes(seat);
  const end = ids.findIndex((id, at) => !(at === 0 && faceUp) && !knows(state, id));
  return end < 0 ? ids : ids.slice(0, end);
}

/** The top card of a deck while this device's player knows it, else null. */
export function seenTop(state: KnownState, deck: ListedDeck, seat: number): CardInstance | null {
  const id = deckIds(state, deck, seat)[0];
  if (id === undefined || !((deck === "deck" && state.faceUpDecks.includes(seat)) || knows(state, id))) return null;
  return state.game.cards[id] ?? null;
}

/**
 * What a tap on a deck opens: its deck list ("list") while its top card is unknown, the panel of the known cards ("top"), or the top card itself ("card") for a deck played with that card faceup and
 * nothing known under it.
 */
export type DeckOpens = "list" | "top" | "card";

export function deckOpens(state: KnownState, deck: ListedDeck, seat: number): DeckOpens {
  const known = knownCards(state, deck, seat).length;
  if (known === 0) return "list";
  return known === 1 && deck === "deck" && state.faceUpDecks.includes(seat) ? "card" : "top";
}
