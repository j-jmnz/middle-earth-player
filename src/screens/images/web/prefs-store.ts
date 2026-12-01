// user.db `settings`, key "pictures": the web app's picture settings (state.ts), one JSON row beside the table's ("table") and the keyboard's ("keys"). Read once when the databases open, written on
// each change. The phone, the desktop and the browser dev build never read or write the row.
import { eq } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { settings, type StoredJson } from "../../data/user-schema";
import { parsePicturePrefs, picturesStore, type PicturePrefs } from "./state";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

export const PICTURES_KEY = "pictures";

export function readPicturePrefs<TRun>(user: Db<TRun>): PicturePrefs {
  const row = user.select({ value: settings.value }).from(settings).where(eq(settings.key, PICTURES_KEY)).get();
  return parsePicturePrefs(row?.value ?? null);
}

export function writePicturePrefs<TRun>(user: Db<TRun>, value: PicturePrefs): void {
  const json = value as unknown as StoredJson;
  user.insert(settings).values({ key: PICTURES_KEY, value: json }).onConflictDoUpdate({ target: settings.key, set: { value: json } }).run();
}

/** Loads the settings into their store and writes every later change back. Returns the unsubscribe. */
export function bindPicturePrefs<TRun>(user: Db<TRun>, warn: (message: string) => void): () => void {
  try {
    picturesStore.getState().hydrate(readPicturePrefs(user));
  } catch (error: unknown) {
    warn(`Picture settings did not load (${error instanceof Error ? error.message : "unknown error"}); the defaults are used`);
  }
  picturesStore.getState().setRuntime({ loaded: true });
  return picturesStore.subscribe((state, previous) => {
    if (state.prefs === previous.prefs) return;
    try {
      writePicturePrefs(user, state.prefs);
    } catch (error: unknown) {
      warn(`Picture settings were not saved (${error instanceof Error ? error.message : "unknown error"})`);
    }
  });
}
