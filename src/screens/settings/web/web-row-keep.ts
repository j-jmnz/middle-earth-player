// A restore keeps the web app's own `web` row when the file has none (docs/architecture.md, Web app, Browsers). A backup made in the Android app or the desktop app holds no such row, and a Restore
// replaces every setting, so the player who answered the Android notice would see it again on the very path the notice sends them along. The row (the notice's answer, the install steps' answer, the
// time of the last backup) is read before the restore and put back after it when the restored settings lack it; a file that has the row wins, as before. Web app only: backup-run.ts calls this under
// `webAppBuild()`, and backup-db.ts, which the phone's backup shares, is unchanged.
import { eq } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import type { ExpoSQLiteDatabase } from "drizzle-orm/expo-sqlite";

import { settings } from "../../data/user-schema";
import { WEB_KEY, type WebPrefs } from "../../browser/prefs";
import { writeRow } from "../../data/settings-row";
import { restoreBackup, type RestoreResult } from "./backup-db";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

/** Writes `kept` as the `web` row unless the settings hold one. Returns whether it wrote. */
export function keepWebRow<TRun>(user: Db<TRun>, kept: WebPrefs): boolean {
  if (user.select({ key: settings.key }).from(settings).where(eq(settings.key, WEB_KEY)).get()) return false;
  writeRow(user, WEB_KEY, kept);
  return true;
}

/** `restoreBackup`, and after an accepted restore the web app's row put back if the file had none. */
export async function restoreKeepingWebRow(user: ExpoSQLiteDatabase, bytes: Uint8Array, kept: WebPrefs): Promise<RestoreResult> {
  const result = await restoreBackup(user, bytes);
  if (result.ok) keepWebRow(user, kept);
  return result;
}
