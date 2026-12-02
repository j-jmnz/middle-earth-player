// user.db `settings`, key "pictures": the web app's picture settings (state.ts), one JSON row beside the table's ("table") and the keyboard's ("keys"). Read once when the databases open, written on
// each change. The phone, the desktop and the browser dev build never read or write the row.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { bindRow } from "../../data/settings-row";
import { parsePicturePrefs, picturesStore } from "./state";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

export const PICTURES_KEY = "pictures";

/** Loads the settings into their store and writes every later change back. Returns the unsubscribe. */
export function bindPicturePrefs<TRun>(user: Db<TRun>, warn: (message: string) => void): () => void {
  return bindRow(
    user,
    {
      key: PICTURES_KEY,
      parse: parsePicturePrefs,
      noun: "Picture settings",
      store: { value: (state) => state.prefs, hydrate: (prefs) => picturesStore.getState().hydrate(prefs), subscribe: picturesStore.subscribe, loaded: () => picturesStore.getState().setRuntime({ loaded: true }) },
    },
    warn,
  );
}
