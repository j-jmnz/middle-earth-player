// The Core Set's four decks a progression offers wherever its decks are chosen (docs/design-system.md, Progression): the briefing's seats, Release order and the Decks tab.
// A deck is copied into the progression's list when the player chooses it, so a progression adds no deck the player did not ask for.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import type { PrebuiltDeck } from "../../catalog/prebuilt-deck";
import { deckListsStore } from "../deck/deck-lists-store";
import { prebuiltDecks } from "../deck/import";
import { writeDeck } from "../deck/store";

/** The Core Set's four decks, as the Learn to Play prints them. Their cards are in the pool of every step. */
export function coreDecks(): readonly PrebuiltDeck[] {
  return prebuiltDecks().filter((deck) => deck.source === "ltp.starter-decks");
}

/** The Core Set decks a list does not hold yet: one is held while a deck of the list has its name, so a copy the player renamed is offered again. */
export function coreDeckOffers(listed: readonly { name: string }[]): readonly PrebuiltDeck[] {
  const names = new Set(listed.map((deck) => deck.name));
  return coreDecks().filter((deck) => !names.has(deck.name));
}

/** Copies a Core Set deck into a progression's list and returns the copy's id. */
export function addCoreDeck<TRun>(user: BaseSQLiteDatabase<"sync", TRun>, deck: PrebuiltDeck, list: string): string {
  const id = writeDeck(user, { id: null, name: deck.name, heroes: deck.heroes, cards: deck.cards, side: deck.sideboard });
  deckListsStore.getState().move(id, list);
  return id;
}
