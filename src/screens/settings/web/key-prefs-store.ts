// user.db `settings`, key "keys": the keyboard's settings on the web and the desktop (src/ui/web/key-prefs.ts), one JSON row beside the table's ("table", store.ts). Read
// once when the databases open (store.canvaskit.ts binds it with the table's), written on each change. The phone never reads or writes the row.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { keyPrefs, parseKeyPrefs, type KeyPrefs } from "../../../ui/web/key-prefs";
import { bindRow } from "../../data/settings-row";
import { e2eBuild } from "../../nav/e2e";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

export const KEYS_KEY = "keys";

// The e2e-test build (the seeded export the screenshots and the desktop smoke open) counts the first-game question as answered, so a scripted table opens as it always did.
const parse = (value: unknown): KeyPrefs => (e2eBuild() ? { ...parseKeyPrefs(value), stopsAsked: true } : parseKeyPrefs(value));

/** Loads the keyboard's settings into their store and writes every later change back, as the table's settings are (store.ts). Returns the unsubscribe. */
export function bindKeyPrefs<TRun>(user: Db<TRun>, warn: (message: string) => void): () => void {
  return bindRow(
    user,
    { key: KEYS_KEY, parse, noun: "Keyboard settings", store: { value: (state) => state.prefs, hydrate: (prefs) => keyPrefs.getState().hydrate(prefs), subscribe: keyPrefs.subscribe } },
    warn,
  );
}
