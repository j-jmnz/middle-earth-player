// The feats' half of a sync (docs/architecture.md, Accounts, Earned feats): send the device's feats, take the account's, keep the union with the earlier date of each. It runs inside an upload
// and a get (sync-run.ts) and on its own when the automatic upload finds the saves need no upload (auto.ts), so the feats of two devices meet whichever save the player keeps. The Feats
// screen never reads any of it. A failure changes nothing and says nothing: the next sync sends the same rows again. The caller holds the lock (restore-lock.ts).
import type { ExpoSQLiteDatabase } from "drizzle-orm/expo-sqlite";

import { shareableFeats, takeFeats, type FeatRow } from "../data/feat-merge";
import { syncFeatRows } from "./api";
import type { AccountIo } from "./io";

/** Sends `rows` (the device's feats unless the caller read them earlier), takes what the account answers and stores the time. Returns whether the exchange was made. */
export async function syncFeats(user: ExpoSQLiteDatabase, io: AccountIo, rows: readonly FeatRow[] = shareableFeats(user)): Promise<boolean> {
  try {
    const answer = await syncFeatRows(io, rows);
    if (!answer.ok) return false;
    takeFeats(user, answer.value);
    await io.tokens.merge({ featsAt: io.now() });
    return true;
  } catch (error: unknown) {
    console.warn(`The feats were not synced: ${error instanceof Error ? error.message : "unknown error"}`);
    return false;
  }
}
