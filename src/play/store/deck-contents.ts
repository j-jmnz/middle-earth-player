// The deck lists a tap on a deck opens (docs/design-system-table.md, Reading panels; docs/brief.md, Deck lists): every card of a player's deck or of the encounter deck in
// this game, the copies of one card as one row, in a fixed order. It says nothing a player at a real table does not know: a player builds their deck, and the quest names the
// encounter sets, whose contents are printed. It never says where a card is now (in the deck, in a hand, in play, discarded, set aside) or the order of the deck, so a row is
// the same while the card moves, and the rows come by encounter set or by type, then by name.
//
// What the list holds is read from the game's cards (the engine keeps every card it made, wherever it lies):
//   - The encounter list: every encounter card of an encounter set (scenarioOwned), quest stages, the campaign card, the Nightmare and mode cards, and the caves and regions of a map
//     left out, with the cards of an encounter set a Quick-build left out (set-aside.ts, AsideUnused). The second decks (the Corsair deck, a Balrog deck) are encounter sets too:
//     their cards are listed under their set.
//   - A player's list: every player card of that seat (seatsOf) but its heroes, contracts and the cards a choice takes out of the collection (families/misc/collection.ts).
// Both lists change only at the Setup (the cards it makes) and when a card leaves or changes hands in sight of the players: never when a card moves between hidden places.
// Pure, so a test reads it; nothing in the engine reads it.
import { memoOf, type StateMemo } from "../../rules/interpret/constant-records.ts";
import { scenarioOwned, type CardType, type PrintedCard } from "../../rules/core/printed.ts";
import { fallenBase, reanimatedBase } from "../../rules/core/derived-card.ts";
import type { CardInstance } from "../../rules/core/state.ts";
import type { ReduceContext, ScenarioState } from "../../rules/engine/reduce.ts";
import { pictureKey } from "../canvas/picture-key.ts";
import { asideSorter } from "./set-aside.ts";

/** The decks that open a list. */
export type ListedDeck = "deck" | "encounterDeck";

/** A row: the copies of one printing (`code`) on the side the list shows (`picture`, its picture key), how many (`count`), and the group it is listed under (`group`: the encounter set, or the printed type of a player card, "Ally"). */
export type DeckRow = { readonly code: string; readonly picture: string; readonly count: number; readonly group: string };

/** The rows, in their groups' order, and the number of cards in all. `grouped`: the rows come from more than one group, so the panel lists each group under its name. */
export type DeckContents = { readonly rows: readonly DeckRow[]; readonly total: number; readonly grouped?: true };

const EMPTY: DeckContents = { rows: [], total: 0 };

// Card types that are never part of the encounter deck: the quest deck, the campaign card, the Nightmare setup card, a map's caves and regions.
const NOT_ENCOUNTER: ReadonlySet<CardType> = new Set<CardType>(["quest", "campaign", "nightmare", "cave", "region"]);
// Card types that are never part of a player's deck: the heroes and contracts the player starts with, the campaign card.
const NOT_PLAYER: ReadonlySet<CardType> = new Set<CardType>(["hero", "contract", "campaign", "quest", "nightmare", "cave", "region"]);
// The order of a player list's groups: the types a deck holds, in the order a decklist prints them.
const PLAYER_ORDER: readonly CardType[] = ["ally", "attachment", "event", "player-side-quest", "treasure", "player-objective", "objective"];

// Whether a printed card is a player's hero by another name (an Objective Hero is a hero the scenario gives).
function isHero(printed: PrintedCard): boolean {
  return printed.type === "hero" || (printed.type === "objective" && printed.typeName === "Objective Hero");
}

// Whether a printed card is one a player's deck lists: a player card that is not a hero, a contract or the campaign card.
function isListedPlayerCard(printed: PrintedCard): boolean {
  return !scenarioOwned(printed) && !NOT_PLAYER.has(printed.type) && !isHero(printed);
}

// The seat each player card belongs to in a game: its owner, else the seat whose heroes, deck, hand or discard pile holds it, else its controller. A card in no seat's
// piles and under no one's control (in the victory display, the encounter discard pile, removed from the game, a campaign card set aside) is no seat's: the state does not say
// whose deck it came from, so it leaves the list, which happens only when the card leaves a seat in sight of the players.
function seatsOf(game: ScenarioState): (id: string) => number | null {
  const listed = new Map<string, number>();
  game.seats.forEach((seat, at) => {
    for (const ids of [seat.heroes, seat.deck, seat.hand, seat.discard]) for (const id of ids) listed.set(id, at);
  });
  return (id) => {
    const card = game.cards[id];
    return card?.owner ?? listed.get(id) ?? card?.controller ?? null;
  };
}

// The side a listed card is pictured on: a card's own printing, as the list names it, never the side it lies on now (a facedown card, a flipped Grotto location).
function listedPicture(code: string): string {
  return pictureKey({ code, face: "A" });
}

// Where a card of the game is listed: its group and the group's place, or null when this list leaves it out.
type Listing = { group: string; order: number } | null;

// The encounter list's rule (the file's header): an encounter card of an encounter set, no quest card and no card of a Quick-build set left out; by encounter set.
function encounterListing(sort: ReturnType<typeof asideSorter>): (card: CardInstance, printed: PrintedCard, code: string) => Listing {
  return (card, printed, code) => {
    if (!scenarioOwned(printed) || NOT_ENCOUNTER.has(printed.type)) return null;
    if (card.zone === "setAside" && sort(printed, code) === "unused") return null;
    return { group: printed.encounterSet ?? "", order: 0 };
  };
}

// A player list's rule: a player card of the seat that is no hero, contract or collection card; by printed type, in a decklist's order.
function playerListing(game: ScenarioState, seat: number): (card: CardInstance, printed: PrintedCard) => Listing {
  const seatOf = seatsOf(game);
  return (card, printed) => {
    if (!isListedPlayerCard(printed) || card.collection != null || seatOf(card.id) !== seat) return null;
    const at = PLAYER_ORDER.indexOf(printed.type);
    return { group: printed.typeName || printed.type, order: at < 0 ? PLAYER_ORDER.length : at };
  };
}

// The printing a derived code was made from (rules/core/derived-card.ts); any other code is its own.
const printedCode = (code: string): string => fallenBase(reanimatedBase(code));

// The code a card is listed by: its own printing. A card the engine shows under a derived code (a Reanimated Dead, a Ship-objective, a turncoat: rules/core/derived-card.ts) is the
// card it was made from, so a facedown Reanimated Dead stays on its seat's row and the list never says what lies under it (mec108.reanimated-dead). A card that shows another side
// now (a Grotto location, families/uncharted/grotto.ts) is listed by the side it was dealt on, the lower code of its two.
function listedCode(card: CardInstance): string {
  const code = printedCode(card.code);
  return card.other != null && card.other < code ? card.other : code;
}

function build(game: ScenarioState, ctx: ReduceContext, deck: ListedDeck, seat: number): DeckContents {
  const listing = deck === "encounterDeck" ? encounterListing(asideSorter(game, ctx)) : playerListing(game, seat);
  const counts = new Map<string, { code: string; name: string; group: string; order: number; count: number }>();
  for (const card of Object.values(game.cards)) {
    const code = listedCode(card);
    const printed = ctx.cards.get(code);
    if (!printed) continue;
    const listed = listing(card, printed, code);
    if (!listed) continue;
    const entry = counts.get(code);
    if (entry) entry.count += 1;
    else counts.set(code, { code, name: printed.name, ...listed, count: 1 });
  }
  if (counts.size === 0) return EMPTY;
  const entries = [...counts.values()];
  const grouped = new Set(entries.map((entry) => entry.group)).size > 1;
  entries.sort((left, right) => left.order - right.order || (grouped ? left.group.localeCompare(right.group) : 0) || left.name.localeCompare(right.name) || left.code.localeCompare(right.code));
  const rows = entries.map((entry): DeckRow => ({ code: entry.code, picture: listedPicture(entry.code), count: entry.count, group: entry.group }));
  return { rows, total: entries.reduce((sum, entry) => sum + entry.count, 0), ...(grouped ? { grouped: true as const } : {}) };
}

const ENCOUNTER: StateMemo<DeckContents> = new WeakMap();
const PLAYERS: StateMemo<readonly DeckContents[]> = new WeakMap();

/** The list of a deck in a game: the encounter deck's, or the player deck of `seat`. The same game and context give the same object. */
export function deckContents(game: ScenarioState, ctx: ReduceContext, deck: ListedDeck, seat: number): DeckContents {
  if (deck === "encounterDeck") return memoOf(ENCOUNTER, game, ctx, () => build(game, ctx, deck, seat));
  const all = memoOf(PLAYERS, game, ctx, () => game.seats.map((_, at) => build(game, ctx, "deck", at)));
  return all[seat] ?? EMPTY;
}

/**
 * The copies of a card in this game, for the card screen (docs/brief.md, Deck lists): the cards of the encounter list, or of a player's list, that print the title and type of `code`
 * (a copy is by title, rr.unique-cards). So copies printed under a code each count as copies (Forgotten Shade, 304118 to 304120), and a two-sided card counts for the title on either
 * side (a Grotto location turned to its Underwater side). `cardId` is the copy on the table that was read, whose own seat's list is counted; a card read from a list by its code alone
 * counts in the list of `seat`, the shown one. Null for a card no list holds: a hero, a quest card, a card that left its seat.
 */
export function cardCopies(game: ScenarioState, ctx: ReduceContext, code: string, seat: number, cardId?: string): { count: number; deck: ListedDeck } | null {
  const read = ctx.cards.get(printedCode(code));
  if (!read) return null;
  const deck: ListedDeck = scenarioOwned(read) ? "encounterDeck" : "deck";
  const from = deck === "deck" && cardId != null && game.cards[cardId] ? seatsOf(game)(cardId) : seat;
  if (from == null) return null;
  const listing = deck === "encounterDeck" ? encounterListing(asideSorter(game, ctx)) : playerListing(game, from);
  const prints = (side: string | undefined) => {
    const printed = side == null ? undefined : ctx.cards.get(printedCode(side));
    return printed?.name === read.name && printed.type === read.type;
  };
  const count = Object.values(game.cards).filter((card) => {
    if (!prints(card.code) && !prints(card.other)) return false;
    const dealt = listedCode(card);
    const printed = ctx.cards.get(dealt);
    return printed != null && listing(card, printed, dealt) != null;
  }).length;
  return count > 0 ? { count, deck } : null;
}

/**
 * The list as one string, for a subscription: a state that changes nothing the panel draws gives an equal string, so the panel does not render (.claude/rules/code-standards.md,
 * Rendering the table and screens). The first line says whether the rows are grouped, then a line for each row. `deckContentsFromKey` reads it back.
 */
export function deckContentsKey(game: ScenarioState, ctx: ReduceContext, deck: ListedDeck, seat: number): string {
  const list = deckContents(game, ctx, deck, seat);
  return [list.grouped ? "1" : "0", ...list.rows.map((row) => [row.code, row.picture, row.count, row.group].join("\t"))].join("\n");
}

export function deckContentsFromKey(key: string): DeckContents {
  const [first = "0", ...lines] = key.split("\n");
  const rows = lines.map((line): DeckRow => {
    const [code = "", picture = "", count = "1", group = ""] = line.split("\t");
    return { code, picture, count: Number(count), group };
  });
  return { rows, total: rows.reduce((sum, row) => sum + row.count, 0), ...(first === "1" ? { grouped: true as const } : {}) };
}
