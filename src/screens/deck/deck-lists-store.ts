// user.db `settings`, key "deck-lists": the player's deck lists (deck-lists.ts) and the one open. A settings row rather than a column of
// `decks`, so a backup, the online save and an older build carry it as they carry every setting; a deck id it names that is gone is skipped
// where the decks are read. Read once when the databases open and written on each change; Reset all settings never touches it.
import { eq } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

import { collectionOf } from "../../catalog/collections";
import { collectionStore } from "../collection/store";
import { settings, type StoredJson } from "../data/user-schema";
import {
  addDeckList,
  deckListsRow,
  listOfDeck,
  moveDeckToList,
  NO_DECK_LISTS,
  openDeckList,
  parseDeckLists,
  removeDeckList,
  renameDeckList,
  setListCollection,
  type DeckList,
  type DeckLists,
} from "./deck-lists";
import { NEW_DECK_ID } from "./draft";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

const DECK_LISTS_KEY = "deck-lists";

type DeckListsState = DeckLists & {
  hydrate: (saved: DeckLists) => void;
  add: (id: string, name: string, collection: string | null) => void;
  rename: (id: string, name: string) => void;
  setCollection: (id: string, collection: string | null) => void;
  remove: (id: string) => void;
  move: (deck: string, list: string | null) => void;
  setOpen: (list: string | null) => void;
};

export const deckListsStore = createStore<DeckListsState>()((set, get) => {
  const now = (): DeckLists => ({ lists: get().lists, open: get().open });
  return {
    ...NO_DECK_LISTS,
    hydrate: (saved) => set(saved),
    add: (id, name, collection) => set(addDeckList(now(), id, name, collection)),
    rename: (id, name) => set(renameDeckList(now(), id, name)),
    setCollection: (id, collection) => set(setListCollection(now(), id, collection)),
    remove: (id) => set(removeDeckList(now(), id)),
    move: (deck, list) => set(moveDeckToList(now(), deck, list)),
    setOpen: (list) => set(openDeckList(now(), list)),
  };
});

/** The deck lists and the open one; the same object while they are unchanged. */
export function useDeckLists(): readonly DeckList[] {
  return useStore(deckListsStore, (state) => state.lists);
}

/** The open list's id, or null while every deck shows. */
export function useOpenDeckList(): string | null {
  return useStore(deckListsStore, (state) => state.open);
}

/** The list a deck is in: the open one for a deck not saved yet, which goes there on its first save (placeNewDeck). */
function deckListOf(state: DeckLists, deck: string): DeckList | null {
  if (deck === NEW_DECK_ID) return state.lists.find((item) => item.id === state.open) ?? null;
  return listOfDeck(state, deck);
}

/**
 * The id of the collection a deck's cards are read against (docs/brief.md, Deckbuilding): its list's collection, or the active one for a deck
 * in no list, in a list that names none or in one whose collection was deleted.
 */
export function useDeckCollection(deck: string): string {
  const named = useStore(deckListsStore, (state) => deckListOf(state, deck)?.collection ?? null);
  return useStore(collectionStore, (state) => collectionOf(state, named).id);
}

/** A deck saved for the first time, or made by Import or Duplicate, goes into the list: the open one, or the one given (a duplicate's source's). */
export function placeNewDeck(deck: string, list?: string | null): void {
  const target = list === undefined ? deckListsStore.getState().open : list;
  if (target != null) deckListsStore.getState().move(deck, target);
}

export function readDeckLists<TRun>(user: Db<TRun>): DeckLists {
  const row = user.select({ value: settings.value }).from(settings).where(eq(settings.key, DECK_LISTS_KEY)).get();
  return parseDeckLists(row?.value ?? null);
}

export function writeDeckLists<TRun>(user: Db<TRun>, saved: DeckLists): void {
  const json: StoredJson = deckListsRow(saved);
  user.insert(settings).values({ key: DECK_LISTS_KEY, value: json }).onConflictDoUpdate({ target: settings.key, set: { value: json } }).run();
}

/**
 * Loads the deck lists into their store and writes every later change back. Returns the unsubscribe. A row that cannot be read leaves no
 * lists and is written over by the next change; `warn` hears each failure.
 */
export function bindDeckLists<TRun>(user: Db<TRun>, warn: (message: string) => void): () => void {
  try {
    deckListsStore.getState().hydrate(readDeckLists(user));
  } catch (error: unknown) {
    warn(`The deck lists did not load (${error instanceof Error ? error.message : "unknown error"}); every deck shows until the next change is saved`);
  }
  return deckListsStore.subscribe((state, previous) => {
    if (state.lists === previous.lists && state.open === previous.open) return;
    try {
      writeDeckLists(user, { lists: state.lists, open: state.open });
    } catch (error: unknown) {
      warn(`The deck lists were not saved (${error instanceof Error ? error.message : "unknown error"})`);
    }
  });
}
