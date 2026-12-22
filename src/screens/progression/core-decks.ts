// The ready decks a progression offers wherever its decks are chosen (docs/design-system.md, Progression): the briefing's seats, Release order and the Decks tab. They are the Core Set's four
// decks, and the four Starter Decks once the pool holds their packs (the repackaged release order).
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

/** The heading the data files the Starter Decks under (data/decks/prebuilt.json). */
export const STARTER_DECKS = "Starter Decks";

/** The packs a pool holds, as the offers ask it: a set, or a collection read the other way round. */
export type HeldPacks = { has: (pack: string) => boolean };

/** The ready decks of a pool, the ones it reached last first: each Starter Deck whose own pack is in it, then the Core Set's. */
export function readyDecks(pool: HeldPacks): readonly PrebuiltDeck[] {
  return [...prebuiltDecks().filter((deck) => deck.group === STARTER_DECKS && deck.product !== undefined && pool.has(deck.product)), ...coreDecks()];
}

/** The ready decks a list does not hold yet: one is held while a deck of the list has its name, so a copy the player renamed is offered again. */
export function deckOffers(listed: readonly { name: string }[], pool: HeldPacks): readonly PrebuiltDeck[] {
  const names = new Set(listed.map((deck) => deck.name));
  return readyDecks(pool).filter((deck) => !names.has(deck.name));
}

/** Copies a ready deck into a progression's list and returns the copy's id. */
export function addReadyDeck<TRun>(user: BaseSQLiteDatabase<"sync", TRun>, deck: PrebuiltDeck, list: string): string {
  const id = writeDeck(user, { id: null, name: deck.name, heroes: deck.heroes, cards: deck.cards, side: deck.sideboard });
  deckListsStore.getState().move(id, list);
  return id;
}
