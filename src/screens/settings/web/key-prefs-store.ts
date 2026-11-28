// user.db `settings`, key "keys": the keyboard's settings on the web and the desktop (src/ui/web/key-prefs.ts), one JSON row beside the table's ("table", store.ts). Read
// once when the databases open (store.canvaskit.ts binds it with the table's), written on each change. The phone never reads or writes the row.
import { eq } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { keyPrefs, parseKeyPrefs, type KeyPrefs } from "../../../ui/web/key-prefs";
import { settings, type StoredJson } from "../../data/user-schema";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

export const KEYS_KEY = "keys";

export function readKeyPrefs<TRun>(user: Db<TRun>): KeyPrefs {
  const row = user.select({ value: settings.value }).from(settings).where(eq(settings.key, KEYS_KEY)).get();
  return parseKeyPrefs(row?.value ?? null);
}

export function writeKeyPrefs<TRun>(user: Db<TRun>, value: KeyPrefs): void {
  const json = value as unknown as StoredJson;
  user.insert(settings).values({ key: KEYS_KEY, value: json }).onConflictDoUpdate({ target: settings.key, set: { value: json } }).run();
}

/** Loads the keyboard's settings into their store and writes every later change back, as the table's settings are (store.ts). Returns the unsubscribe. */
export function bindKeyPrefs<TRun>(user: Db<TRun>, warn: (message: string) => void): () => void {
  try {
    keyPrefs.getState().hydrate(readKeyPrefs(user));
  } catch (error: unknown) {
    warn(`Keyboard settings did not load (${error instanceof Error ? error.message : "unknown error"}); the defaults are used`);
  }
  return keyPrefs.subscribe((state, previous) => {
    if (state.prefs === previous.prefs) return;
    try {
      writeKeyPrefs(user, state.prefs);
    } catch (error: unknown) {
      warn(`Keyboard settings were not saved (${error instanceof Error ? error.message : "unknown error"})`);
    }
  });
}
