// user.db `settings`, key "keys": the desktop settings of the web and the desktop (the keyboard's, and Fit the table to the window; src/ui/web/key-prefs.ts), one JSON row beside the table's ("table", store.ts). Read
// once when the databases open (store.canvaskit.ts binds it with the table's), written on each change. The phone never reads or writes the row.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { keyPrefs, parseKeyPrefs } from "../../../ui/web/key-prefs";
import { bindRow } from "../../data/settings-row";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

export const KEYS_KEY = "keys";

/** Loads the desktop settings into their store and writes every later change back, as the table's settings are (store.ts). Returns the unsubscribe. */
export function bindKeyPrefs<TRun>(user: Db<TRun>, warn: (message: string) => void): () => void {
  return bindRow(
    user,
    { key: KEYS_KEY, parse: parseKeyPrefs, noun: "Desktop settings", store: { value: (state) => state.prefs, hydrate: (prefs) => keyPrefs.getState().hydrate(prefs), subscribe: keyPrefs.subscribe } },
    warn,
  );
}
