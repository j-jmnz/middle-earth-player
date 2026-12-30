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

// The cards of a player's deck an open choice shows: the top cards a search picks from (Pick with `top`; Galadriel, 142003:A:2), or the looked cards the player puts back (ArrangeTop). Read from the
// instruction that waits (windows/choices.ts, askTarget), so a list the effect still holds after its shuffle teaches nothing (Heed the Dream, 12009:A:1).
function shownByChoice(game: ScenarioState): readonly string[] {
  const data = topFrame(game)?.data;
  if (game.window?.kind !== "choose" || data?.kind !== "effect" || data.wait?.kind !== "target") return NO_IDS;
  const { instruction, seat } = data.wait.item;
  if (instruction.verb === "Pick" && instruction.pick.from === "deck" && instruction.pick.top != null) return game.seats[seat]?.deck.slice(0, instruction.pick.top) ?? NO_IDS;
  return instruction.verb === "ArrangeTop" ? (data.looked ?? NO_IDS) : NO_IDS;
}

// The cards of a deck whose place among the cards that stayed in it changed, between the first and the last such place: a player put them in an order. A card drawn or added moves none.
function rearranged(was: readonly string[], deck: readonly string[]): ReadonlySet<string> {
  const now = new Set(deck);
  const then = new Set(was);
  const before = was.filter((id) => now.has(id));
  const after = deck.filter((id) => then.has(id));
  const first = before.findIndex((id, at) => id !== after[at]);
  return new Set(first < 0 ? NO_IDS : before.slice(first, before.findLastIndex((id, at) => id !== after[at]) + 1));
}

// The seats that saw a card go onto a deck: the player whose hand held it, every seat for one that lay faceup in play or in a discard pile, and no one for any other.
function witnesses(before: ScenarioState, id: string): readonly number[] {
  const card = before.cards[id];
  if (card?.zone === "hand") return before.seats.flatMap((seat, at) => (seat.hand.includes(id) ? [at] : []));
  const open = card != null && card.face !== "down" && (inPlay(card.zone) || card.zone === "discard" || card.zone === "encounterDiscard");
  return open ? before.seats.map((_, at) => at) : [];
}

// The cards the running effects looked at: a player may put them back in an order no one else sees.
const lookedAt = (game: ScenarioState): readonly string[] => game.stack.flatMap((frame) => (frame.data?.kind === "effect" ? (frame.data.looked ?? NO_IDS) : NO_IDS));

/**
 * How the table came to its new state: a move at this device, or an update of an online table that brought one move or several at once (a reconnection). At this device every seat is the one
 * player's, who sees each order made; at an online table a seat keeps nothing of an order another seat made, and the states of several moves do not say which seat made it.
 */
export type SeenUpdate = "local" | "one" | "several";

const NONE_HIDDEN: ReadonlySet<string> = new Set();

// The cards of a changed deck whose order only the seat that made it knows.
function hiddenOrder(before: ScenarioState, was: readonly string[], deck: readonly string[], update: SeenUpdate): ReadonlySet<string> {
  if (update === "local") return NONE_HIDDEN;
  const looked = lookedAt(before);
  return update === "one" ? new Set(looked) : new Set([...looked, ...rearranged(was, deck)]);
}

/** What the players know of the decks after one more change of the table. The same object while nothing changed. */
export function nextSeen(seen: SeenCards, before: ScenarioState, after: ScenarioState, update: SeenUpdate = "local"): SeenCards {
  const was = decksOf(before);
  const decks = decksOf(after);
  const window = after.window !== before.window ? after.window : null;
  const looks = window?.kind === "look" || window?.kind === "choose";
  if (seen.size === 0 && !looks && decks.every((deck, at) => deck === was[at])) return seen;
  const next = new Map<string, readonly number[]>();
  const arranger = update === "one" && before.window && "seat" in before.window ? before.window.seat : null;
  const learn = (id: string, seats: readonly number[]) => {
    const known = next.get(id) ?? [];
    const more = seats.filter((seat) => !known.includes(seat));
    if (more.length > 0) next.set(id, [...known, ...more]);
  };
  decks.forEach((deck, at) => {
    const moved = deck !== was[at];
    // Every shuffle moves the seed cursor and writes the deck anew (rules/interpret/verbs.ts, shuffleEncounterDeck; rules/families/deck/moves.ts, shuffleSeatDeck). The states do not tell it from another
    // random result in the same move as a draw, so that forgets the deck too: the table never shows a card it is not sure of.
    if (moved && after.seedCursor !== before.seedCursor) return;
    const held = moved ? new Set(was[at]) : null;
    // Only the seat that answered the open choice saw where the looked cards went: every other seat forgets them, moved or not.
    const hidden = moved ? hiddenOrder(before, was[at] ?? NO_IDS, deck, update) : NONE_HIDDEN;
    for (const id of deck) {
      const seats = seen.get(id);
      const still = seats && hidden.has(id) ? seats.filter((seat) => seat === arranger) : seats;
      if (still && still.length > 0) next.set(id, still.length === seats?.length ? seats : still);
      if (held && !held.has(id)) learn(id, witnesses(before, id));
    }
  });
  // A look also shows a shadow card or a card of a second deck: only the cards of these decks count.
  if (looks) {
    const inDeck = new Set(decks.flat());
    for (const id of window.kind === "look" ? window.cardIds : shownByChoice(after)) if (inDeck.has(id)) learn(id, [window.seat]);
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
