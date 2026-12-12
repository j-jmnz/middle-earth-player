// The deck list's and the RingsDB import's words in English (docs/design-system.md, Decks): the list bar, the filter sheet and the lines the import says.
// The Italian entry is in it/deck-list.ts.
import type { Word } from "../types.ts";

export const deckList = {
  // The list bar and the list's headings.
  dlSearch: "Search",
  dlStatusAll: "All",
  dlStatusReady: "Ready",
  dlStatusNotReady: "Not ready",
  dlOfficialOnly: "Official only",
  dlWithFanMade: "With fan-made",
  dlViewCards: "Cards",
  dlViewList: "List",
  dlFavourites: "Favourites",
  dlOtherDecks: "Other decks",
  dlShownOf: (shown: number, total: number) => `${shown} of ${total} decks`,

  // The filter sheet.
  dlFilterDecks: "Filter decks",
  dlCloseFilter: "Close filter",
  dlThreatAtLeast: "Starting threat, at least",
  dlThreatAtMost: "Starting threat, at most",
  dlHeroTrait: "Hero trait",
  dlAny: "Any",
  dlAppliedOnly: "Applied only",
  dlAppliedOnlyDetail: "Only decks where the app applies every card",

  // The RingsDB import.
  dlRingsDbField: "RingsDB URL or decklist ID",
  dlImporting: "Importing from RingsDB…",
  dlImported: (name: string) => `Imported ${name}`,
  dlImportedDropped: (name: string, dropped: string) => `Imported ${name}. ${dropped}`,
  dlNotRingsDb: "That is not a RingsDB deck or decklist.",
  dlUnreadable: "That decklist could not be read.",
  dlPrivateDeck: "That deck isn't shared. Its owner needs to turn on Share my decks in their RingsDB account settings.",
  dlMissingDeck: "RingsDB has no deck with that number.",
  dlDeckLimitOne: "Deck limit is 1.",
  dlNoAnswer: "RingsDB didn't answer. Check your connection and try again.",
  dlCouldntSend: (kind: "deck" | "decklist", status: number) => `RingsDB couldn't send that ${kind} (error ${status}). Try again later.`,
  dlNoDecklist: "RingsDB has no published decklist with that number.",
  dlWontSend: "RingsDB won't send that deck. Check the link goes to your own deck, and that Share my decks is on and saved in your RingsDB account settings.",
  dlDroppedCount: (count: number) => `Dropped ${count} ${count === 1 ? "card" : "cards"}.`,
  dlDroppedNamed: (list: string) => `Dropped ${list}.`,
  dlDroppedNamedMore: (list: string, more: number) => `Dropped ${list} and ${more} more ${more === 1 ? "card" : "cards"}.`,
  dlNotAppliedOf: (off: number, total: number) => `${off} of ${total} cards with text not applied`,
} satisfies Record<string, Word>;
