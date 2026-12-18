// What the Saves group's buttons do, as plain async functions (a component body holds no try/catch). Each returns the sentence to show.
import type { ExpoSQLiteDatabase } from "drizzle-orm/expo-sqlite";

import { backupFileName, hasSqliteHeader, REFUSALS } from "./backup-file";
import { exportBackup, restoreBackup, type RestoreResult } from "./backup-db";
import { rememberRestored } from "./backup-note";
import { downloadBytes } from "./backup-io";
import { pickFile } from "../../../ui/web/pick-file";
import { flushRuns } from "../../data/pending-runs";
import { wordsNow } from "../../../ui/words";
import { placeWords } from "./where";
import { restoreKeepingWebRow } from "./web-row-keep";
import { webPrefsStore } from "../../browser/prefs";
import { webAppBuild } from "../../nav/webapp";

export type Say = { text: string; failed: boolean };

/**
 * Serialize user.db and hand it to the browser as a download. Nothing is sent anywhere. The runs still queued are written first, so the file holds them
 * (.claude/rules/code-standards.md, Saving). The sentence says the file is ready, not saved: the browser, or the desktop's save dialog, decides whether it lands, and says so itself.
 */
export async function backUp(user: ExpoSQLiteDatabase, now: Date): Promise<Say> {
  try {
    flushRuns();
    const name = backupFileName(now);
    downloadBytes(await exportBackup(user), name);
    const w = wordsNow();
    return { text: w.backupReadyToSave({ name, place: placeWords(w) }), failed: false };
  } catch (error: unknown) {
    console.warn(`The backup was not made: ${error instanceof Error ? error.message : "unknown error"}`);
    return { text: wordsNow().backupFailed, failed: true };
  }
}

// The web app keeps its own settings row through a restore whose file has none (web-row-keep.ts); the desktop keeps nothing of it.
function restoreFile(user: ExpoSQLiteDatabase, bytes: Uint8Array): Promise<RestoreResult> {
  return webAppBuild() ? restoreKeepingWebRow(user, bytes, webPrefsStore.getState().prefs) : restoreBackup(user, bytes);
}

export type Picked = { bytes: Uint8Array; name: string };

/** The picked file (its bytes and its name), null when the picker was closed, or the sentence when it is plainly not a backup. */
export async function pickBackup(): Promise<Picked | Say | null> {
  const file = await pickFile();
  if (!file) return null;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    return hasSqliteHeader(bytes) ? { bytes, name: file.name } : { text: REFUSALS.notDatabase, failed: true };
  } catch {
    return { text: REFUSALS.damaged, failed: true };
  }
}

/**
 * Restore the picked file. `reload` runs after an accepted restore so every screen reads the restored games; the file's name is left for the page that opens after it.
 * The runs still queued are written first, into the database the restore replaces, so none of them lands in the restored one afterwards.
 * `beforeRestore` is the page's step for the online save (settings/online-save/restore.ts): it runs before the restore, and the sentence it returns is added to the success line.
 */
export async function restore(user: ExpoSQLiteDatabase, { bytes, name }: Picked, reload: () => void, beforeRestore?: () => Promise<string | null>): Promise<Say> {
  flushRuns();
  const more = await beforeRestore?.();
  const result = await restoreFile(user, bytes);
  if (!result.ok) return { text: REFUSALS[result.reason], failed: true };
  rememberRestored(name);
  reload();
  const w = wordsNow();
  return { text: more ? w.backupRestoredReloadMore({ more }) : w.backupRestoredReload, failed: false };
}
