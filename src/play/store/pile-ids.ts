// Rules: dcce.corsair-deck, dcce.uncharted-deck, dcce.grotto-deck, emce.caves-deck, emce.evil-creatures-deck, dwd.durins-bane (data/rules/entries.json; ledger lines 901801:A:2 to A:4). The piles the table draws, by name (docs/design-system-table.md, Piles):
// the four every table shows, the second slot's, and the victory display. Which of the second slot's piles a game has is decided here from the state, once. Pure.
import type { ScenarioState } from "../../rules/core/state.ts";

// The four piles every table shows, and the second slot's: the Corsair deck and its discard pile while the scenario has a Corsair deck (dcce.corsair-deck), the Smaug deck and its discard pile in The Battle of Lake-town (docs/scenarios/standalone-scenarios/the-battle-of-lake-town.md, The Battle of Lake-town), the Evil Creatures deck and its
// discard pile while it deals that (emce.evil-creatures-deck), or one deck alone: the Uncharted deck (dcce.uncharted-deck), the Grotto deck (dcce.grotto-deck) or the Caves deck
// (emce.caves-deck), the Balrog deck and its discard pile in Shadow and Flame Nightmare (the setup card's lines 901801:A:2 to A:4), or the Harad deck lying under The Cross-roads (mec112.setup-journey-to-the-cross-roads). The victory display is a pile too, at staging's right end, only while a card is in it (ltp.victory-display). Only the discard piles and the victory display open a list.
export type BasePileId = "deck" | "discard" | "encounterDeck" | "encounterDiscard";
export type SecondPileId = "corsairDeck" | "corsairDiscard" | "unchartedDeck" | "grottoDeck" | "evilCreaturesDeck" | "evilCreaturesDiscard" | "balrogDeck" | "balrogDiscard" | "ravenDeck" | "ravenDiscard" | "cavesDeck" | "haradDeck" | "angmarOrcDeck" | "powerOfMordorDeck" | "investigationDeck" | "smaugDeck" | "smaugDiscard" | "sackDeck" | "sharkeyDeck" | "riddleDeck" | "wolfDeck" | "wolfDiscard" | "riverDeck" | "riverDiscard" | "breeLandersDeck";
export type VictoryPileId = "victory";
export type PileId = BasePileId | SecondPileId | VictoryPileId;

// The second slot's decks, which stand in its left place, and its discard piles, in its right one.
export const SECOND_DECKS = ["corsairDeck", "unchartedDeck", "grottoDeck", "evilCreaturesDeck", "balrogDeck", "ravenDeck", "cavesDeck", "haradDeck", "angmarOrcDeck", "powerOfMordorDeck", "smaugDeck", "investigationDeck", "sackDeck", "sharkeyDeck", "riddleDeck", "wolfDeck", "riverDeck", "breeLandersDeck"] as const satisfies readonly SecondPileId[];
export const SECOND_DISCARDS = ["corsairDiscard", "evilCreaturesDiscard", "balrogDiscard", "ravenDiscard", "smaugDiscard", "wolfDiscard", "riverDiscard"] as const satisfies readonly SecondPileId[];
export const PILES: readonly BasePileId[] = ["deck", "discard", "encounterDeck", "encounterDiscard"];
export const SECOND_PILES: readonly SecondPileId[] = ["corsairDeck", "corsairDiscard"];
const EVIL_CREATURES_PILES: readonly SecondPileId[] = ["evilCreaturesDeck", "evilCreaturesDiscard"];
const BALROG_PILES: readonly SecondPileId[] = ["balrogDeck", "balrogDiscard"];
const RAVEN_PILES: readonly SecondPileId[] = ["ravenDeck", "ravenDiscard"];
const UNCHARTED_PILES: readonly SecondPileId[] = ["unchartedDeck"];
const GROTTO_PILES: readonly SecondPileId[] = ["grottoDeck"];
const CAVES_PILES: readonly SecondPileId[] = ["cavesDeck"];
const HARAD_PILES: readonly SecondPileId[] = ["haradDeck"];
const ANGMAR_PILES: readonly SecondPileId[] = ["angmarOrcDeck"];
const POWER_OF_MORDOR_PILES: readonly SecondPileId[] = ["powerOfMordorDeck"];
const INVESTIGATION_PILES: readonly SecondPileId[] = ["investigationDeck"];
const SMAUG_PILES: readonly SecondPileId[] = ["smaugDeck", "smaugDiscard"];
const SACK_PILES: readonly SecondPileId[] = ["sackDeck"];
const SHARKEY_PILES: readonly SecondPileId[] = ["sharkeyDeck"];
const RIDDLE_PILES: readonly SecondPileId[] = ["riddleDeck"];
const WOLF_PILES: readonly SecondPileId[] = ["wolfDeck", "wolfDiscard"];
const RIVER_PILES: readonly SecondPileId[] = ["riverDeck", "riverDiscard"];
const BREE_LANDERS_PILES: readonly SecondPileId[] = ["breeLandersDeck"];
const NONE_PILES: readonly SecondPileId[] = [];

export const PILE_WORDS: Readonly<Record<PileId, string>> = {
  deck: "Deck",
  discard: "Discard pile",
  encounterDeck: "Encounter deck",
  encounterDiscard: "Encounter discard pile",
  corsairDeck: "Corsair deck",
  corsairDiscard: "Corsair discard pile",
  unchartedDeck: "Uncharted deck",
  grottoDeck: "Grotto deck",
  evilCreaturesDeck: "Evil Creatures deck",
  evilCreaturesDiscard: "Evil Creatures discard pile",
  balrogDeck: "Balrog deck",
  balrogDiscard: "Balrog discard pile",
  ravenDeck: "Raven deck",
  ravenDiscard: "Raven discard pile",
  cavesDeck: "Caves deck",
  haradDeck: "Harad deck",
  angmarOrcDeck: "Orc deck",
  powerOfMordorDeck: "Power of Mordor deck",
  investigationDeck: "Investigation deck",
  smaugDeck: "Smaug deck",
  smaugDiscard: "Smaug discard pile",
  sackDeck: "Sack deck",
  sharkeyDeck: "Sharkey deck",
  riddleDeck: "Riddle deck",
  wolfDeck: "Wolf deck",
  wolfDiscard: "Wolf discard pile",
  riverDeck: "River deck",
  riverDiscard: "River discard pile",
  breeLandersDeck: "Bree-landers deck",
  victory: "Victory display",
};

const WORDS_BY_ZONE: Readonly<Record<string, string>> = PILE_WORDS;

/** What a named deck's reshuffle says, like the encounter deck's: "The Corsair discard pile (4) is shuffled into the Corsair deck" (`count` left out, no number). A deck with no words says "its deck". */
export function reshuffleWords(zone: string, count?: number): string {
  const deck = WORDS_BY_ZONE[zone];
  const name = deck?.endsWith(" deck") ? deck.slice(0, -" deck".length) : null;
  const pile = `${name ? `${name} discard pile` : "discard pile"}${count == null ? "" : ` (${count})`}`;
  return `The ${pile} is shuffled into ${name ? `the ${name} deck` : "its deck"}`;
}

/** The second slot's piles this game has, one family of them: the Corsair pair once the Corsair deck is prepared, until it ends (families/sea/corsair.ts); the Evil Creatures pair once the scenario has dealt that deck; the Balrog pair once Shadow and Flame Nightmare's setup card has formed it; else the Grotto deck while the scenario deals one (dcce.grotto-deck), else the Uncharted deck while it deals that, else the Harad deck once dealt (Journey to the Cross-roads), else the Caves deck once dealt. */
export function secondPilesOf(game: Pick<ScenarioState, "corsairDeck" | "uncharted" | "piles">): readonly SecondPileId[] {
  if (game.corsairDeck !== undefined) return SECOND_PILES;
  if (game.piles?.evilCreaturesDeck !== undefined) return EVIL_CREATURES_PILES;
  if (game.piles?.balrogDeck !== undefined) return BALROG_PILES;
  if (game.piles?.ravenDeck !== undefined) return RAVEN_PILES;
  if (game.uncharted?.grotto === true) return GROTTO_PILES;
  if (game.uncharted !== undefined) return UNCHARTED_PILES;
  if (game.piles?.haradDeck !== undefined) return HARAD_PILES;
  if (game.piles?.angmarOrcDeck !== undefined) return ANGMAR_PILES;
  if (game.piles?.powerOfMordorDeck !== undefined) return POWER_OF_MORDOR_PILES;
  if (game.piles?.investigationDeck !== undefined) return INVESTIGATION_PILES;
  if (game.piles?.smaugDeck !== undefined) return SMAUG_PILES;
  // We Must Away, Ere Break of Day: the Sack deck the Setup builds (hob.sack-deck, 131023:A:1).
  if (game.piles?.sackDeck !== undefined) return SACK_PILES;
  if (game.piles?.sharkeyDeck !== undefined) return SHARKEY_PILES;
  // Riddles in the Dark: the Riddle Deck of the Setup (503003:A:1).
  if (game.piles?.riddleDeck !== undefined) return RIDDLE_PILES;
  // The Fell Summer decks (alep.wolf-deck, alep.river-deck, alep.bree-landers-deck).
  if (game.piles?.wolfDeck !== undefined) return WOLF_PILES;
  if (game.piles?.riverDeck !== undefined) return RIVER_PILES;
  if (game.piles?.breeLandersDeck !== undefined) return BREE_LANDERS_PILES;
  return game.piles?.cavesDeck !== undefined ? CAVES_PILES : NONE_PILES;
}

/** Whether a pile's cards are shown face up on top: a discard pile (the one on top is the last put there). A tap on one opens its list; a deck's does not (docs/design-system-table.md, Piles). */
export function isDiscardPile(pile: PileId): boolean {
  return pile === "discard" || pile === "encounterDiscard" || pile === "corsairDiscard" || pile === "evilCreaturesDiscard" || pile === "balrogDiscard" || pile === "ravenDiscard" || pile === "smaugDiscard" || pile === "wolfDiscard" || pile === "riverDiscard";
}

/** Whether a tap on a pile opens its list: a discard pile or the victory display. */
export function opensList(pile: PileId): boolean {
  return isDiscardPile(pile) || pile === "victory";
}

const NONE: readonly string[] = [];

/** The cards of a pile, bottom first: the shown seat's deck or discard pile, the encounter pair, the second slot's piles. */
export function pileIds(game: ScenarioState, pile: PileId, seat: number): readonly string[] {
  switch (pile) {
    case "deck":
      return game.seats[seat]?.deck ?? NONE;
    case "discard":
      return game.seats[seat]?.discard ?? NONE;
    case "encounterDeck":
      return game.encounterDeck;
    case "encounterDiscard":
      return game.encounterDiscard;
    case "corsairDeck":
      return game.corsairDeck ?? NONE;
    case "corsairDiscard":
      return game.corsairDiscard ?? NONE;
    case "unchartedDeck":
    case "grottoDeck":
      return game.uncharted?.deck ?? NONE;
    case "evilCreaturesDeck":
    case "evilCreaturesDiscard":
    case "balrogDeck":
    case "balrogDiscard":
    case "ravenDeck":
    case "ravenDiscard":
    case "cavesDeck":
    case "haradDeck":
    case "angmarOrcDeck":
    case "powerOfMordorDeck":
    case "investigationDeck":
    case "smaugDeck":
    case "smaugDiscard":
    case "sackDeck":
    case "sharkeyDeck":
    case "riddleDeck":
    case "wolfDeck":
    case "wolfDiscard":
    case "riverDeck":
    case "riverDiscard":
    case "breeLandersDeck":
      return game.piles?.[pile] ?? NONE;
    case "victory":
      return game.victory;
  }
}

// At the table that shows both players (layout/halves.ts) a player's own piles and fold stack name their seat ("pile:deck@1"), so each keeps its id whoever is asked.
const SEAT_MARK = "@";

/** The id of a seat's own pile at the table that shows both players. */
export const seatPile = (id: string, seat: number): string => `${id}${SEAT_MARK}${seat}`;

/** A pile's id without its seat, and the seat it names: null on a shared pile, and on every pile of a table that shows one seat. */
export function pileOfSeat(id: string): { pile: string; seat: number | null } {
  const at = id.lastIndexOf(SEAT_MARK);
  return at < 0 ? { pile: id, seat: null } : { pile: id.slice(0, at), seat: Number(id.slice(at + 1)) };
}

/** The seat whose deck or discard pile holds the card, or null when it is in neither. */
export function pileSeatOf(game: Pick<ScenarioState, "seats" | "cards">, cardId: string): number | null {
  const zone = game.cards[cardId]?.zone;
  if (zone !== "deck" && zone !== "discard") return null;
  const seat = game.seats.findIndex((one) => one[zone].includes(cardId));
  return seat < 0 ? null : seat;
}
