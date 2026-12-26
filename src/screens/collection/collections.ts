// The player's named collections (docs/brief.md, Deckbuilding): each is the switches of src/catalog/collection.ts under a name, the official
// packs switched off and the fan-made packs switched on, and one of them is active. The saved row keeps the active collection's two lists at
// its top level as well, so a build from before named collections, a restored backup or a synced device reads the one the player uses.
import { z } from "zod";

import type { PoolReach } from "../../campaign/progression/pool";
import { parseCollection, parseFanMadeOn } from "../../catalog/collection";

// `through`: on a progression's computed collection, how far its pool goes ("Only cards up to ...", `reachWord` in src/screens/progression/step-words.ts); never saved.
export type SavedCollection = { id: string; name: string; notOwned: readonly string[]; fanMadeOn: readonly string[]; through?: PoolReach };

// `computed`: the collections a progression computes (src/campaign/progression/pool.ts, progressionCollection). They are never saved, never listed among `collections`
// and never active; `collectionOf` answers their ids, so a deck list that names one reads its packs like any other.
export type Collections = { active: string; collections: readonly SavedCollection[]; computed?: readonly SavedCollection[] };

/** The collection a row from before named collections becomes: every switch the player had, under one name. */
export const FIRST_COLLECTION_ID = "main";
export const FIRST_COLLECTION_NAME = "My collection";

/** The longest name a collection or a deck list keeps: a chip and a row show it whole on a phone. */
export const NAME_MAX = 40;

const savedSchema = z.object({
  active: z.string(),
  collections: z.array(z.object({ id: z.string().min(1), name: z.string(), notOwned: z.array(z.string()), fanMadeOn: z.array(z.string()).optional() })),
});

const sorted = (codes: readonly string[]): string[] => [...new Set(codes)].sort();

/** A name as the player typed it, trimmed and cut to NAME_MAX; null when nothing is left. */
export function cleanName(name: string): string | null {
  const trimmed = name.trim().replace(/\s+/g, " ").slice(0, NAME_MAX).trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * The saved row as collections. A row with a list of collections keeps each one it can read (a duplicate id once, a blank name as the first
 * collection's name) and the active one, or the first when the active id names none; any other row (every save before named collections, or
 * none) is one collection with the switches it holds, so no player loses a switch.
 */
export function parseCollections(value: unknown): Collections {
  const parsed = savedSchema.safeParse(value);
  if (parsed.success) {
    const seen = new Set<string>();
    const collections = parsed.data.collections.flatMap((item) => {
      if (seen.has(item.id)) return [];
      seen.add(item.id);
      return [{ id: item.id, name: cleanName(item.name) ?? FIRST_COLLECTION_NAME, notOwned: sorted(item.notOwned), fanMadeOn: sorted(item.fanMadeOn ?? []) }];
    });
    const first = collections[0];
    if (first) return { active: seen.has(parsed.data.active) ? parsed.data.active : first.id, collections };
  }
  return { active: FIRST_COLLECTION_ID, collections: [{ id: FIRST_COLLECTION_ID, name: FIRST_COLLECTION_NAME, notOwned: parseCollection(value), fanMadeOn: parseFanMadeOn(value) }] };
}

/** The collection with this id (a saved one, or a progression's computed one), or the active one when the id is null or names none (a deck list whose collection was deleted, or whose progression is gone). */
export function collectionOf(state: Collections, id: string | null): SavedCollection {
  const found = id == null ? undefined : (state.collections.find((item) => item.id === id) ?? state.computed?.find((item) => item.id === id));
  // parseCollections never returns an empty list, and removeCollection never empties one.
  return found ?? state.collections.find((item) => item.id === state.active) ?? (state.collections[0] as SavedCollection);
}

/** The row to save: the collections, the active id, and the active collection's lists at the top level for an older build. */
export function collectionsRow(state: Collections): { notOwned: string[]; fanMadeOn?: string[]; active: string; collections: { id: string; name: string; notOwned: string[]; fanMadeOn: string[] }[] } {
  const active = collectionOf(state, null);
  const collections = state.collections.map((item) => ({ id: item.id, name: item.name, notOwned: [...item.notOwned], fanMadeOn: [...item.fanMadeOn] }));
  // A save with no fan-made pack on keeps the top-level shape it always had.
  return active.fanMadeOn.length > 0
    ? { notOwned: [...active.notOwned], fanMadeOn: [...active.fanMadeOn], active: state.active, collections }
    : { notOwned: [...active.notOwned], active: state.active, collections };
}

/** The collections with the active one's switches changed. */
export function changeActive(state: Collections, change: (item: SavedCollection) => SavedCollection): Collections {
  return { ...state, collections: state.collections.map((item) => (item.id === collectionOf(state, null).id ? change(item) : item)) };
}

/** A new collection, made active: `notOwned` is its first switches (none off for everything owned, every pack for nothing owned). */
export function addCollection(state: Collections, id: string, name: string, notOwned: readonly string[]): Collections {
  return { ...state, active: id, collections: [...state.collections, { id, name, notOwned: sorted(notOwned), fanMadeOn: [] }] };
}

export function renameCollection(state: Collections, id: string, name: string): Collections {
  return { ...state, collections: state.collections.map((item) => (item.id === id ? { ...item, name } : item)) };
}

/** The collections without this one. The last one is kept; when the active one goes, the first left becomes active. */
export function removeCollection(state: Collections, id: string): Collections {
  const collections = state.collections.filter((item) => item.id !== id);
  const first = collections[0];
  if (!first) return state;
  return { ...state, active: state.active === id ? first.id : state.active, collections };
}

export function chooseCollection(state: Collections, id: string): Collections {
  return state.collections.some((item) => item.id === id) ? { ...state, active: id } : state;
}

/** A new id for a collection or a deck list: the time and a random tail (Hermes has no global `crypto`), under the prefix. */
export function newId(prefix: string, now: number = Date.now(), random: () => number = Math.random): string {
  return `${prefix}-${now.toString(36)}-${Math.floor(random() * 36 ** 6).toString(36).padStart(6, "0")}`;
}
