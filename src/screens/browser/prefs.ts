// user.db `settings`, key "web": what the web app remembers about its own install and backup (docs/architecture.md, Web app), one JSON row beside the table's ("table"), the keyboard's
// ("keys") and the pictures' ("pictures"). `installNotNow` is the player's answer to the install steps (install-sheet.tsx) and `androidNotNow` the answer to the Android app notice (android-sheet.tsx); `backedUpAt` is the time Back up saves last made a file
// (the Saves page says it, settings/web/backup-group.tsx). Read once when the databases open and written on each change. The row is a setting like the others, so a backup holds it and
// a restore brings back the time its file was made, never the time of the restore; a file with no such row leaves this one as it was (settings/web/web-row-keep.ts). The phone, the desktop and the browser dev build never read or write it.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { createStore } from "zustand/vanilla";

import { bindRow } from "../data/settings-row";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

export const WEB_KEY = "web";

export type WebPrefs = { installNotNow: boolean; androidNotNow: boolean; backedUpAt: number | null };

export const DEFAULT_WEB_PREFS: WebPrefs = { installNotNow: false, androidNotNow: false, backedUpAt: null };

/** The stored value, defaulted where a key is missing or malformed. */
export function parseWebPrefs(value: unknown): WebPrefs {
  const row = typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  const at = row.backedUpAt;
  return { installNotNow: row.installNotNow === true, androidNotNow: row.androidNotNow === true, backedUpAt: typeof at === "number" && Number.isFinite(at) && at > 0 ? at : null };
}

export type WebPrefsState = {
  prefs: WebPrefs;
  update: (change: Partial<WebPrefs>) => void;
  hydrate: (prefs: WebPrefs) => void;
  /** The row is read: until then neither the install steps, the Android notice nor the backup time are shown. */
  loaded: boolean;
  setLoaded: () => void;
};

export const webPrefsStore = createStore<WebPrefsState>()((set, get) => ({
  prefs: DEFAULT_WEB_PREFS,
  update: (change) => set({ prefs: { ...get().prefs, ...change } }),
  hydrate: (prefs) => set({ prefs }),
  loaded: false,
  setLoaded: () => set({ loaded: true }),
}));

/** Loads the row into its store and writes every later change back. Returns the unsubscribe. */
export function bindWebPrefs<TRun>(user: Db<TRun>, warn: (message: string) => void): () => void {
  return bindRow(
    user,
    {
      key: WEB_KEY,
      parse: parseWebPrefs,
      noun: "The web app's settings",
      store: { value: (state) => state.prefs, hydrate: (prefs) => webPrefsStore.getState().hydrate(prefs), subscribe: webPrefsStore.subscribe, loaded: () => webPrefsStore.getState().setLoaded() },
    },
    warn,
  );
}
