// The feats the device holds as rows to send, and the rows it takes in (docs/architecture.md, Accounts, Earned feats): a union with the earlier date. Only the feats of the catalogue
// (`FEATS`) cross: a printed achievement's row names a save and a tick the player can take back, so it stays on the device and in its backups. A row that comes in has no run. It never
// deletes a row, and a row that is already here keeps its run and takes only an earlier date.
import { eq } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { FEATS } from "../../campaign/feats/catalogue";
import { listFeats } from "./feat-store";
import { feats } from "./user-schema";

type UserDb<TRun> = BaseSQLiteDatabase<"sync", TRun>;

/** A feat and the time it was earned (ms since 1970). */
export type FeatRow = { id: string; earnedAt: number };

const KNOWN: ReadonlySet<string> = new Set(FEATS.map((feat) => feat.id));

/** The device's feats of the catalogue, oldest first. */
export function shareableFeats<TRun>(user: UserDb<TRun>): FeatRow[] {
  return listFeats(user).filter((row) => KNOWN.has(row.id)).map(({ id, earnedAt }) => ({ id, earnedAt }));
}

/** Adds the rows the device lacks and moves a later date to the earlier one. A row of an id not in the catalogue, or with a date that is not a time, is skipped. Returns how many rows it changed. */
export function takeFeats<TRun>(user: UserDb<TRun>, rows: readonly FeatRow[]): number {
  const held = new Map(user.select({ id: feats.id, earnedAt: feats.earnedAt }).from(feats).all().map((row) => [row.id, row.earnedAt]));
  const changes = rows.filter((row) => KNOWN.has(row.id) && Number.isSafeInteger(row.earnedAt) && row.earnedAt > 0 && (held.get(row.id) ?? Infinity) > row.earnedAt);
  if (changes.length === 0) return 0;
  user.transaction((tx) => {
    for (const row of changes) {
      if (held.has(row.id)) tx.update(feats).set({ earnedAt: row.earnedAt }).where(eq(feats.id, row.id)).run();
      else tx.insert(feats).values({ id: row.id, earnedAt: row.earnedAt, runId: null }).onConflictDoNothing().run();
    }
  });
  return changes.length;
}
