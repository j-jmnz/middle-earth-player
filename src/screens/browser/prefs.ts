// user.db `settings`, key "web": what the web app remembers about its own install and backup (docs/architecture.md, Web app), one JSON row beside the table's ("table"), the keyboard's
// ("keys") and the pictures' ("pictures"). `installNotNow` is the player's answer to the install steps (install-sheet.tsx); `backedUpAt` is the time Back up saves last made a file
// (the Saves page says it, settings/web/backup-group.tsx). Read once when the databases open and written on each change. The row is a setting like the others, so a backup holds it and
// a restore brings back the time its file was made, never the time of the restore. The phone, the desktop and the browser dev build never read or write it.
import { eq } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { createStore } from "zustand/vanilla";

import { settings, type StoredJson } from "../data/user-schema";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

export const WEB_KEY = "web";

export type WebPrefs = { installNotNow: boolean; backedUpAt: number | null };

export const DEFAULT_WEB_PREFS: WebPrefs = { installNotNow: false, backedUpAt: null };

/** The stored value, defaulted where a key is missing or malformed. */
export function parseWebPrefs(value: unknown): WebPrefs {
  const row = typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  const at = row.backedUpAt;
  return { installNotNow: row.installNotNow === true, backedUpAt: typeof at === "number" && Number.isFinite(at) && at > 0 ? at : null };
}

export type WebPrefsState = {
  prefs: WebPrefs;
  update: (change: Partial<WebPrefs>) => void;
  hydrate: (prefs: WebPrefs) => void;
  /** The row is read: until then neither the install steps nor the backup time are shown. */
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

export function readWebPrefs<TRun>(user: Db<TRun>): WebPrefs {
  const row = user.select({ value: settings.value }).from(settings).where(eq(settings.key, WEB_KEY)).get();
  return parseWebPrefs(row?.value ?? null);
}

export function writeWebPrefs<TRun>(user: Db<TRun>, value: WebPrefs): void {
  const json = value as unknown as StoredJson;
  user.insert(settings).values({ key: WEB_KEY, value: json }).onConflictDoUpdate({ target: settings.key, set: { value: json } }).run();
}

/** Loads the row into its store and writes every later change back. Returns the unsubscribe. */
export function bindWebPrefs<TRun>(user: Db<TRun>, warn: (message: string) => void): () => void {
  try {
    webPrefsStore.getState().hydrate(readWebPrefs(user));
  } catch (error: unknown) {
    warn(`The web app's settings did not load (${error instanceof Error ? error.message : "unknown error"}); the defaults are used`);
  }
  webPrefsStore.getState().setLoaded();
  return webPrefsStore.subscribe((state, previous) => {
    if (state.prefs === previous.prefs) return;
    try {
      writeWebPrefs(user, state.prefs);
    } catch (error: unknown) {
      warn(`The web app's settings were not saved (${error instanceof Error ? error.message : "unknown error"})`);
    }
  });
}
