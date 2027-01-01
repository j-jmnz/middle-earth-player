// user.db `settings`, key "progression": the player's progressions (src/campaign/progression/row.ts, docs/brief.md Progression). A settings row, so a backup, the online save and an older
// build carry it as they carry every setting. Read once when the databases open and written on each change; Reset all settings never touches it, since it holds the player's own journeys, like
// the decks. What each progression has won is not here: the run records say (src/campaign/progression/judge.ts).
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

import { addProgression, archiveProgression, parseProgressions, progressionsRow, removeProgression, renameProgression, restoreProgression, skipStep, type NewProgression, type Progression } from "../../campaign/progression/row";
import type { ProgressionPath } from "../../campaign/progression/schema";
import { bindRow } from "./settings-row";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

export const PROGRESSION_KEY = "progression";

type ProgressionRow = ReturnType<typeof progressionsRow>;

type ProgressionState = {
  progressions: readonly Progression[];
  // The row as saved, made with the list: the same object while the list is.
  row: ProgressionRow;
  /** The row is read: until then the hub shows no journey of this kind. */
  loaded: boolean;
  hydrate: (saved: readonly Progression[]) => void;
  setLoaded: () => void;
  add: (input: NewProgression) => void;
  rename: (id: string, name: string) => void;
  remove: (id: string) => void;
  archive: (id: string, now?: number) => void;
  restore: (id: string) => void;
  skip: (path: ProgressionPath, id: string, step: string, skip: boolean) => void;
};

const made = (progressions: readonly Progression[]): Pick<ProgressionState, "progressions" | "row"> => ({ progressions, row: progressionsRow(progressions) });

export const progressionStore = createStore<ProgressionState>()((set, get) => {
  // A change that leaves the list as it was leaves the state as it was, so nothing is written.
  const change = (next: readonly Progression[]): void => {
    if (next !== get().progressions) set(made(next));
  };
  return {
    ...made([]),
    loaded: false,
    hydrate: (saved) => set(made(saved)),
    setLoaded: () => set({ loaded: true }),
    add: (input) => change(addProgression(get().progressions, input)),
    rename: (id, name) => change(renameProgression(get().progressions, id, name)),
    remove: (id) => change(removeProgression(get().progressions, id)),
    archive: (id, now = Date.now()) => change(archiveProgression(get().progressions, id, now)),
    restore: (id) => change(restoreProgression(get().progressions, id)),
    skip: (path, id, step, skip) => change(skipStep(get().progressions, path, id, step, skip)),
  };
});

/** The player's progressions, in the order they were made; the same array while they are unchanged. */
export function useProgressions(): readonly Progression[] {
  return useStore(progressionStore, (state) => state.progressions);
}

/** Loads the row into its store and writes every later change back. Returns the unsubscribe. A row that cannot be read leaves no progression and is written over by the next change; `warn` hears each failure. */
export function bindProgressions<TRun>(user: Db<TRun>, warn: (message: string) => void): () => void {
  return bindRow(
    user,
    {
      key: PROGRESSION_KEY,
      parse: (value) => progressionsRow(parseProgressions(value)),
      noun: "The progressions",
      store: { value: (state) => state.row, hydrate: (saved) => progressionStore.getState().hydrate(parseProgressions(saved)), subscribe: progressionStore.subscribe, loaded: () => progressionStore.getState().setLoaded() },
    },
    warn,
  );
}
