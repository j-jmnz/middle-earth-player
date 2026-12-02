// One JSON row of user.db's `settings` table bound to a store (docs/architecture.md, Web app): the web app's own settings ("web", "pictures") and the keyboard's ("keys") are read once when the databases
// open, defaulted where the value is missing or malformed, and written back on each change. Each caller gives the row's key, its parser, its store and the words of its two warnings.
// The phone, the desktop and the browser dev build bind only the rows they have.
import { eq } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { settings, type StoredJson } from "./user-schema";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

/** What a bound row needs from its store: the value, a way to load one, a change feed, and what to do once it is read. */
export type RowStore<TState, TValue> = {
  value(state: TState): TValue;
  hydrate(value: TValue): void;
  subscribe(listener: (state: TState, previous: TState) => void): () => void;
  /** Called once the row was read, or failed to be (the screens that wait for the row). */
  loaded?(): void;
};

export type SettingsRow<TState, TValue> = {
  key: string;
  parse(value: unknown): TValue;
  store: RowStore<TState, TValue>;
  /** The start of each warning: "Keyboard settings did not load" and "Keyboard settings were not saved" are `${noun} did not load` and `${noun} were not saved`. */
  noun: string;
};

function message(error: unknown): string {
  return error instanceof Error ? error.message : "unknown error";
}

export function readRow<TRun, TValue>(user: Db<TRun>, key: string, parse: (value: unknown) => TValue): TValue {
  const row = user.select({ value: settings.value }).from(settings).where(eq(settings.key, key)).get();
  return parse(row?.value ?? null);
}

export function writeRow<TRun, TValue>(user: Db<TRun>, key: string, value: TValue): void {
  const json = value as unknown as StoredJson;
  user.insert(settings).values({ key, value: json }).onConflictDoUpdate({ target: settings.key, set: { value: json } }).run();
}

/** Loads the row into its store and writes every later change back. Returns the unsubscribe. */
export function bindRow<TRun, TState, TValue>(user: Db<TRun>, row: SettingsRow<TState, TValue>, warn: (message: string) => void): () => void {
  try {
    row.store.hydrate(readRow(user, row.key, row.parse));
  } catch (error: unknown) {
    warn(`${row.noun} did not load (${message(error)}); the defaults are used`);
  }
  row.store.loaded?.();
  return row.store.subscribe((state, previous) => {
    const value = row.store.value(state);
    if (value === row.store.value(previous)) return;
    try {
      writeRow(user, row.key, value);
    } catch (error: unknown) {
      warn(`${row.noun} were not saved (${message(error)})`);
    }
  });
}
