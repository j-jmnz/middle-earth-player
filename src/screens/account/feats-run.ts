// The feats' half of a sync (docs/architecture.md, Accounts, Earned feats): send the device's feats, take the account's, keep the union with the earlier date of each. It runs inside an upload
// and a get (sync-run.ts) and on its own when the automatic upload finds the saves need no upload (auto.ts), so the feats of two devices meet whichever save the player keeps. The Feats
// screen never reads any of it. A failure changes nothing and says nothing: the next sync sends the same rows again. The caller holds the lock (restore-lock.ts).
import type { ExpoSQLiteDatabase } from "drizzle-orm/expo-sqlite";

import { shareableFeats, shareablePrinted, takeFeats, type FeatRow } from "../data/feat-merge";
import { syncFeatRows } from "./api";
import type { AccountIo } from "./io";

/** What `syncFeats` sends besides the feats. */
export type FeatsSyncOptions = {
  /** The device's feats, when the caller read them earlier; unset, they are read now. */
  rows?: readonly FeatRow[];
  /**
   * Also sends the printed achievements the device's save holds, which REPLACE the account's set (an untick leaves the server). Only a caller whose save is the one kept sets it: an upload that the server
   * accepted, and a get after the restore; a merge on its own never does, so a device the player has not chosen yet (a new one meeting an online save) cannot empty the account's set. The account's set is not taken back.
   */
  withTicks?: boolean;
};

/** Sends the device's feats, takes what the account answers and stores the time. Returns whether the exchange was made. */
export async function syncFeats(user: ExpoSQLiteDatabase, io: AccountIo, options: FeatsSyncOptions = {}): Promise<boolean> {
  try {
    const answer = await syncFeatRows(io, options.rows ?? shareableFeats(user), options.withTicks === true ? shareablePrinted(user) : undefined);
    if (!answer.ok) return false;
    takeFeats(user, answer.value);
    await io.tokens.merge({ featsAt: io.now() });
    return true;
  } catch (error: unknown) {
    console.warn(`The feats were not synced: ${error instanceof Error ? error.message : "unknown error"}`);
    return false;
  }
}
