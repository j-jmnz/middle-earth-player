// user.db `settings`, key "collection": the player's named collections (src/catalog/collections.ts), each with the official packs switched off
// and the fan-made packs switched on, and the active one. The row also keeps the active collection's two lists at its top level as
// `{ notOwned: [...], fanMadeOn: [...] }` (src/catalog/collection.ts), the form every build before named collections reads. No row is one
// collection with every official pack owned and every fan-made one off. Read once when the databases open and written on each change;
// Reset all settings never touches it, since it is the player's, like their decks.
import { eq } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

import { parseCollection, parseFanMadeOn, switchFanMade, switchPacks } from "../../catalog/collection";
import {
  addCollection,
  changeActive,
  chooseCollection,
  collectionOf,
  collectionsRow,
  parseCollections,
  removeCollection,
  renameCollection,
  type Collections,
  type SavedCollection,
} from "../../catalog/collections";
import { NO_PUBLISHERS } from "../data/fan-made";
import { settings, type StoredJson } from "../data/user-schema";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

const COLLECTION_KEY = "collection";

type CollectionState = {
  // Every collection in the player's order, and the active one's id. An unchanged collection keeps its object, so a selector can hold it.
  collections: readonly SavedCollection[];
  active: string;
  // The active collection's sorted pack codes, the same arrays it holds; a new array on every change.
  notOwned: readonly string[];
  // The active collection's fan-made packs switched on, sorted; a new array on every change. A fan-made set starts off.
  fanMadeOn: readonly string[];
  // The publisher of each fan-made pack the catalog holds (`bind` sets it), and the publishers with a set on in the active collection: the same Set until it changes.
  packPublishers: ReadonlyMap<string, string>;
  publishersOn: ReadonlySet<string>;
  hydrate: (saved: Collections) => void;
  setPackPublishers: (publishers: ReadonlyMap<string, string>) => void;
  switchFanMade: (packs: readonly string[], on: boolean) => void;
  switchPacks: (packs: readonly string[], owned: boolean) => void;
  ownAll: () => void;
  ownNone: (every: readonly string[]) => void;
  // The named collections: each change but a rename moves the active one's lists into notOwned and fanMadeOn.
  choose: (id: string) => void;
  add: (id: string, name: string, notOwned: readonly string[]) => void;
  rename: (id: string, name: string) => void;
  remove: (id: string) => void;
};

// The publishers with a set on, as the previous Set when nothing changed, so a subscriber sees no change for a pack of another publisher.
function publishersOf(fanMadeOn: readonly string[], publishers: ReadonlyMap<string, string>, before: ReadonlySet<string>): ReadonlySet<string> {
  const next = new Set(fanMadeOn.flatMap((code) => publishers.get(code) ?? []));
  if (next.size === before.size && [...next].every((id) => before.has(id))) return before;
  return next.size === 0 ? NO_PUBLISHERS : next;
}

export const collectionStore = createStore<CollectionState>()((set, get) => {
  // The state after the collections change: the active one's lists, and its publishers.
  function apply(next: Collections): Partial<CollectionState> {
    const active = collectionOf(next, null);
    const { packPublishers, publishersOn } = get();
    return { collections: next.collections, active: next.active, notOwned: active.notOwned, fanMadeOn: active.fanMadeOn, publishersOn: publishersOf(active.fanMadeOn, packPublishers, publishersOn) };
  }
  const now = (): Collections => ({ active: get().active, collections: get().collections });
  const first = parseCollections(null);
  return {
    collections: first.collections,
    active: first.active,
    notOwned: [],
    fanMadeOn: [],
    packPublishers: new Map(),
    publishersOn: NO_PUBLISHERS,
    hydrate: (saved) => set(apply(saved)),
    setPackPublishers: (packPublishers) => set({ packPublishers, publishersOn: publishersOf(get().fanMadeOn, packPublishers, get().publishersOn) }),
    switchFanMade: (packs, on) => set(apply(changeActive(now(), (item) => ({ ...item, fanMadeOn: switchFanMade(item.fanMadeOn, packs, on) })))),
    switchPacks: (packs, owned) => set(apply(changeActive(now(), (item) => ({ ...item, notOwned: switchPacks(item.notOwned, packs, owned) })))),
    ownAll: () => set(apply(changeActive(now(), (item) => ({ ...item, notOwned: [] })))),
    ownNone: (every) => set(apply(changeActive(now(), (item) => ({ ...item, notOwned: [...new Set(every)].sort() })))),
    choose: (id) => set(apply(chooseCollection(now(), id))),
    add: (id, name, notOwned) => set(apply(addCollection(now(), id, name, notOwned))),
    rename: (id, name) => set(apply(renameCollection(now(), id, name))),
    remove: (id) => set(apply(removeCollection(now(), id))),
  };
});

/** The official packs switched off (collectionOf returns the same object while it is unchanged): in the active collection, or in the collection with this id (a deck list's). */
export function useNotOwned(collection: string | null = null): readonly string[] {
  return useStore(collectionStore, (state) => collectionOf(state, collection).notOwned);
}

/** The fan-made packs switched on: in the active collection, or in the collection with this id (a deck list's). */
export function useFanMadePacksOn(collection: string | null = null): readonly string[] {
  return useStore(collectionStore, (state) => collectionOf(state, collection).fanMadeOn);
}

/** Every collection, in the player's order. */
export function useCollections(): readonly SavedCollection[] {
  return useStore(collectionStore, (state) => state.collections);
}

/** The active collection. */
export function useActiveCollection(): SavedCollection {
  return useStore(collectionStore, (state) => collectionOf(state, null));
}

export function readCollection<TRun>(user: Db<TRun>): string[] {
  const row = user.select({ value: settings.value }).from(settings).where(eq(settings.key, COLLECTION_KEY)).get();
  return parseCollection(row?.value ?? null);
}

/** Every collection the saved row holds, and the active one. */
export function readCollections<TRun>(user: Db<TRun>): Collections {
  const row = user.select({ value: settings.value }).from(settings).where(eq(settings.key, COLLECTION_KEY)).get();
  return parseCollections(row?.value ?? null);
}

/** The fan-made packs the saved row keeps switched on. */
export function readFanMadeOn<TRun>(user: Db<TRun>): string[] {
  const row = user.select({ value: settings.value }).from(settings).where(eq(settings.key, COLLECTION_KEY)).get();
  return parseFanMadeOn(row?.value ?? null);
}

export function writeCollections<TRun>(user: Db<TRun>, saved: Collections): void {
  const json: StoredJson = collectionsRow(saved);
  user.insert(settings).values({ key: COLLECTION_KEY, value: json }).onConflictDoUpdate({ target: settings.key, set: { value: json } }).run();
}

/**
 * Loads the collection into its store and writes every later change back. Returns the unsubscribe. A row that cannot be read
 * leaves everything owned and is written over by the next change; `warn` hears each failure.
 */
export function bindCollection<TRun>(user: Db<TRun>, warn: (message: string) => void, packPublishers: ReadonlyMap<string, string> = new Map()): () => void {
  collectionStore.getState().setPackPublishers(packPublishers);
  try {
    collectionStore.getState().hydrate(readCollections(user));
  } catch (error: unknown) {
    warn(`The collection did not load (${error instanceof Error ? error.message : "unknown error"}); every card counts as owned until the next change is saved`);
  }
  return collectionStore.subscribe((state, previous) => {
    if (state.collections === previous.collections && state.active === previous.active) return;
    try {
      writeCollections(user, { active: state.active, collections: state.collections });
    } catch (error: unknown) {
      warn(`The collection was not saved (${error instanceof Error ? error.message : "unknown error"})`);
    }
  });
}
