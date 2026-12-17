// Where the app returns after an update restarts it (docs/architecture.md, Updates for installed apps): the table or the invite link the player was at. The place is written to
// user.db (`settings`, key "update-return") just before the restart, and the root layout takes it once when the app opens again and goes there. A place older than
// RETURN_MAX_AGE_MS is dropped (an update that never restarted the app must not send the player somewhere days later), and only the online places the sheet writes are accepted.
// The web app needs none: its page loads again at the same address.
import { eq } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { settings, type StoredJson } from "../data/user-schema";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

const RETURN_KEY = "update-return";
/** How long a written place stays good: an update restarts the app within a minute or two. */
export const RETURN_MAX_AGE_MS = 10 * 60 * 1000;

// `/online/<room code>`: the invite link's route (src/screens/routes/online/[code].tsx). A room code is 22 URL-safe characters.
const PLACE = /^\/online\/[A-Za-z0-9_-]{22}$/;

/** Whether a path is one the app may return to after an update. */
export const returnable = (path: string): boolean => PLACE.test(path);

export type StoredReturn = { path: string; at: number };

/** The place read back, or null for a missing, malformed or stale row. */
export function parseReturn(raw: unknown, now: number): string | null {
  if (raw == null || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  if (typeof value.path !== "string" || typeof value.at !== "number" || !Number.isFinite(value.at)) return null;
  if (!returnable(value.path) || now - value.at > RETURN_MAX_AGE_MS || now < value.at - 60_000) return null;
  return value.path;
}

/** Writes the place the app comes back to; a path the sheet may not write is ignored. */
export function rememberReturn<TRun>(user: Db<TRun>, path: string, now: number): void {
  if (!returnable(path)) return;
  const json = { path, at: now } as unknown as StoredJson;
  user.insert(settings).values({ key: RETURN_KEY, value: json }).onConflictDoUpdate({ target: settings.key, set: { value: json } }).run();
}

/** The place to go to, once: the row is deleted whether or not it was good. */
export function takeReturn<TRun>(user: Db<TRun>, now: number): string | null {
  const row = user.select({ value: settings.value }).from(settings).where(eq(settings.key, RETURN_KEY)).get();
  if (!row) return null;
  user.delete(settings).where(eq(settings.key, RETURN_KEY)).run();
  return parseReturn(row.value, now);
}
