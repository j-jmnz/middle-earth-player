// user.db `settings`, key "collection": the official packs the player has switched off and the fan-made packs they have switched on, as
// `{ notOwned: [...], fanMadeOn: [...] }` (src/catalog/collection.ts; the second only once a fan-made pack is on). No row is every official
// pack owned and every fan-made one off. Read once when the databases open and written on each change; Reset all settings never touches it,
// since it is the player's, like their decks.
import { eq } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

import { parseCollection, parseFanMadeOn, switchFanMade, switchPacks } from "../../catalog/collection";
import { settings, type StoredJson } from "../data/user-schema";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

const COLLECTION_KEY = "collection";

type CollectionState = {
  // Sorted pack codes; a new array on every change, so a selector can hold it.
  notOwned: readonly string[];
  // The fan-made packs switched on, sorted; a new array on every change. A fan-made set starts off.
  fanMadeOn: readonly string[];
  // The publisher of each fan-made pack the catalog holds (`bind` sets it), and the publishers with a set on: the same Set until it changes.
  packPublishers: ReadonlyMap<string, string>;
  publishersOn: ReadonlySet<string>;
  hydrate: (notOwned: readonly string[], fanMadeOn?: readonly string[]) => void;
  setPackPublishers: (publishers: ReadonlyMap<string, string>) => void;
  switchFanMade: (packs: readonly string[], on: boolean) => void;
  switchPacks: (packs: readonly string[], owned: boolean) => void;
  ownAll: () => void;
  ownNone: (every: readonly string[]) => void;
};

const NO_PUBLISHERS: ReadonlySet<string> = new Set();

// The publishers with a set on, as the previous Set when nothing changed, so a subscriber sees no change for a pack of another publisher.
function publishersOf(fanMadeOn: readonly string[], publishers: ReadonlyMap<string, string>, before: ReadonlySet<string>): ReadonlySet<string> {
  const next = new Set(fanMadeOn.flatMap((code) => publishers.get(code) ?? []));
  if (next.size === before.size && [...next].every((id) => before.has(id))) return before;
  return next.size === 0 ? NO_PUBLISHERS : next;
}

export const collectionStore = createStore<CollectionState>()((set, get) => ({
  notOwned: [],
  fanMadeOn: [],
  packPublishers: new Map(),
  publishersOn: NO_PUBLISHERS,
  hydrate: (notOwned, fanMadeOn = []) => {
    const { packPublishers, publishersOn } = get();
    set({ notOwned, fanMadeOn, publishersOn: publishersOf(fanMadeOn, packPublishers, publishersOn) });
  },
  setPackPublishers: (packPublishers) => set({ packPublishers, publishersOn: publishersOf(get().fanMadeOn, packPublishers, get().publishersOn) }),
  switchFanMade: (packs, on) => {
    const fanMadeOn = switchFanMade(get().fanMadeOn, packs, on);
    set({ fanMadeOn, publishersOn: publishersOf(fanMadeOn, get().packPublishers, get().publishersOn) });
  },
  switchPacks: (packs, owned) => set({ notOwned: switchPacks(get().notOwned, packs, owned) }),
  ownAll: () => set({ notOwned: [] }),
  ownNone: (every) => set({ notOwned: [...new Set(every)].sort() }),
}));

/** The official packs switched off. */
export function useNotOwned(): readonly string[] {
  return useStore(collectionStore, (state) => state.notOwned);
}

/** The fan-made packs switched on. */
export function useFanMadePacksOn(): readonly string[] {
  return useStore(collectionStore, (state) => state.fanMadeOn);
}

export function readCollection<TRun>(user: Db<TRun>): string[] {
  const row = user.select({ value: settings.value }).from(settings).where(eq(settings.key, COLLECTION_KEY)).get();
  return parseCollection(row?.value ?? null);
}

/** The fan-made packs the saved row keeps switched on. */
export function readFanMadeOn<TRun>(user: Db<TRun>): string[] {
  const row = user.select({ value: settings.value }).from(settings).where(eq(settings.key, COLLECTION_KEY)).get();
  return parseFanMadeOn(row?.value ?? null);
}

export function writeCollection<TRun>(user: Db<TRun>, notOwned: readonly string[], fanMadeOn: readonly string[] = []): void {
  // A save with no fan-made pack on keeps the row it always had.
  const json: StoredJson = fanMadeOn.length > 0 ? { notOwned: [...notOwned], fanMadeOn: [...fanMadeOn] } : { notOwned: [...notOwned] };
  user.insert(settings).values({ key: COLLECTION_KEY, value: json }).onConflictDoUpdate({ target: settings.key, set: { value: json } }).run();
}

/**
 * Loads the collection into its store and writes every later change back. Returns the unsubscribe. A row that cannot be read
 * leaves everything owned and is written over by the next change; `warn` hears each failure.
 */
export function bindCollection<TRun>(user: Db<TRun>, warn: (message: string) => void, packPublishers: ReadonlyMap<string, string> = new Map()): () => void {
  collectionStore.getState().setPackPublishers(packPublishers);
  try {
    collectionStore.getState().hydrate(readCollection(user), readFanMadeOn(user));
  } catch (error: unknown) {
    warn(`The collection did not load (${error instanceof Error ? error.message : "unknown error"}); every card counts as owned until the next change is saved`);
  }
  return collectionStore.subscribe((state, previous) => {
    if (state.notOwned === previous.notOwned && state.fanMadeOn === previous.fanMadeOn) return;
    try {
      writeCollection(user, state.notOwned, state.fanMadeOn);
    } catch (error: unknown) {
      warn(`The collection was not saved (${error instanceof Error ? error.message : "unknown error"})`);
    }
  });
}
