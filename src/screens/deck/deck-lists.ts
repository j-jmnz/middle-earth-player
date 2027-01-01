// The player's deck lists (docs/brief.md, Deckbuilding): named groups of saved decks, like folders. A deck is in one list or in none, and a
// list can name a collection (src/screens/collection/collections.ts) that the editor and the pool of its decks read in place of the active one. `open`
// is the list the deck list and the briefing's deck picker show; null shows every deck.
import { z } from "zod";

import { isProgressionCollection } from "../../campaign/progression/pool";
import { cleanName } from "../collection/collections";

export type DeckList = { id: string; name: string; collection: string | null; decks: readonly string[] };

export type DeckLists = { lists: readonly DeckList[]; open: string | null };

export const NO_DECK_LISTS: DeckLists = { lists: [], open: null };

const savedSchema = z.object({
  lists: z.array(z.object({ id: z.string().min(1), name: z.string(), collection: z.string().nullable().optional(), decks: z.array(z.string()) })),
  open: z.string().nullable().optional(),
});

/** The saved row: each list it can read, once, with a deck in the first list that holds it; anything else is no lists. */
export function parseDeckLists(value: unknown): DeckLists {
  const parsed = savedSchema.safeParse(value);
  if (!parsed.success) return NO_DECK_LISTS;
  const ids = new Set<string>();
  const placed = new Set<string>();
  const lists = parsed.data.lists.flatMap((item) => {
    const name = cleanName(item.name);
    if (ids.has(item.id) || name == null) return [];
    ids.add(item.id);
    const decks = item.decks.filter((deck) => !placed.has(deck));
    for (const deck of decks) placed.add(deck);
    return [{ id: item.id, name, collection: item.collection ?? null, decks }];
  });
  const open = parsed.data.open ?? null;
  return { lists, open: open != null && ids.has(open) ? open : null };
}

/** The row to save. */
export function deckListsRow(state: DeckLists): { lists: { id: string; name: string; collection: string | null; decks: string[] }[]; open: string | null } {
  return { lists: state.lists.map((item) => ({ id: item.id, name: item.name, collection: item.collection, decks: [...item.decks] })), open: state.open };
}

/** The list that holds the deck, or null. */
export function listOfDeck(state: DeckLists, deck: string): DeckList | null {
  return state.lists.find((item) => item.decks.includes(deck)) ?? null;
}

/** The decks the list holds, in the order given; every deck for null or a list that is gone. */
export function decksInList<T extends { id: string }>(decks: readonly T[], lists: readonly DeckList[], list: string | null): readonly T[] {
  const found = list == null ? undefined : lists.find((item) => item.id === list);
  if (!found) return decks;
  const held = new Set(found.decks);
  return decks.filter((deck) => held.has(deck.id));
}

/** A new list at the end, opened when `open` says so: `collection` is the collection its decks read, or null for the active one. */
export function addDeckList(state: DeckLists, id: string, name: string, collection: string | null, open: boolean): DeckLists {
  return { lists: [...state.lists, { id, name, collection, decks: [] }], open: open ? id : state.open };
}

function changeList(state: DeckLists, id: string, change: (item: DeckList) => DeckList): DeckLists {
  return { ...state, lists: state.lists.map((item) => (item.id === id ? change(item) : item)) };
}

export function renameDeckList(state: DeckLists, id: string, name: string): DeckLists {
  return changeList(state, id, (item) => ({ ...item, name }));
}

export function setListCollection(state: DeckLists, id: string, collection: string | null): DeckLists {
  return changeList(state, id, (item) => ({ ...item, collection }));
}

/** The lists with a deleted collection's name taken off: they read the active one, as the sheet's Active collection chip says. */
export function forgetCollection(state: DeckLists, collection: string): DeckLists {
  if (!state.lists.some((item) => item.collection === collection)) return state;
  return { ...state, lists: state.lists.map((item) => (item.collection === collection ? { ...item, collection: null } : item)) };
}

/** The lists without this one: its decks are in no list, and the deck list shows every deck when it was open. */
export function removeDeckList(state: DeckLists, id: string): DeckLists {
  return { lists: state.lists.filter((item) => item.id !== id), open: state.open === id ? null : state.open };
}

/** The deck in this list (out of any other), or in none for null. A list that names no list leaves the deck where it was. */
export function moveDeckToList(state: DeckLists, deck: string, list: string | null): DeckLists {
  if (list != null && !state.lists.some((item) => item.id === list)) return state;
  const lists = state.lists.map((item) => {
    const holds = item.decks.includes(deck);
    if (item.id === list) return holds ? item : { ...item, decks: [...item.decks, deck] };
    return holds ? { ...item, decks: item.decks.filter((code) => code !== deck) } : item;
  });
  return { ...state, lists };
}

/**
 * What the Lists sheet lets the player do with a list. A progression's list (it reads the progression's computed collection) is the progression's own: it keeps its name and its cards, and is removed only by
 * the progression's Delete (deleteProgression, src/screens/progression/put-away.ts), so the sheet offers it no rename, no Cards from and no Delete.
 */
export function listControls(list: Pick<DeckList, "collection">): { own: boolean; rename: boolean; collection: boolean; remove: boolean } {
  const own = list.collection !== null && isProgressionCollection(list.collection);
  return { own, rename: !own, collection: !own, remove: !own };
}

export function openDeckList(state: DeckLists, list: string | null): DeckLists {
  return list == null || state.lists.some((item) => item.id === list) ? { ...state, open: list } : state;
}
