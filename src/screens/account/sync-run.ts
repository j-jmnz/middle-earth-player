// The sync, as plain async functions over an `AccountIo` (docs/architecture.md, Accounts; the way settings/phone-backup-run.ts runs over `PhoneIo`): upload the device's saves, or get the
// online save. The file is the one Back up makes (settings/web/backup-db.ts, `exportBackup`) and the one Restore reads (`restoreBackup`), so an online save is checked as strictly as a
// file from a disk. The tap that replaces the device's saves is the player's answer: `get` and an upload over online changes take an `Answered` that only the page's answering control makes.
import type { ExpoSQLiteDatabase } from "drizzle-orm/expo-sqlite";

import { webAppBuild } from "../nav/webapp";
import { flushRuns } from "../data/pending-runs";
import { webPrefsStore } from "../browser/prefs";
import { exportBackup, restoreBackup, type RestoreResult } from "../settings/web/backup-db";
import { hasSqliteHeader, REFUSALS } from "../settings/web/backup-file";
import { restoreKeepingWebRow } from "../settings/web/web-row-keep";
import { shareableFeats, takeFeats } from "../data/feat-merge";
import { downloadOnline, putOnline } from "./api";
import { readDeviceChange } from "./device-change";
import { syncFeats } from "./feats-run";
import { exclusively } from "./restore-lock";
import type { SaveFacts } from "./facts";
import type { AccountIo } from "./io";
import { wordsNow } from "../../ui/words";
import { failed, noSavesToUpload, refusalText, said, type Say } from "./words";

/**
 * The player's answer to a question that said what would be replaced. Only the control that asked makes one; no run function makes it for itself. `seen` is the revision of the online save
 * the question showed (null when it showed none), so the upload that follows replaces that save and no later one.
 */
export type Answered = { readonly asked: true; readonly seen: string | null };

export type UploadResult =
  | { kind: "done"; say: Say; online: SaveFacts }
  /** The online save is at another revision than the one this device last synced with. Nothing was uploaded; `online` is what the server holds now. */
  | { kind: "conflict"; say: Say; online: SaveFacts | null }
  | { kind: "failed"; say: Say };

export type GetResult = { kind: "done"; say: Say } | { kind: "failed"; say: Say };

// The file of the device's saves, or null when it cannot be made.
async function fileOf(user: ExpoSQLiteDatabase): Promise<Uint8Array | null> {
  try {
    return await exportBackup(user);
  } catch (error: unknown) {
    console.warn(`The online upload was not made: ${error instanceof Error ? error.message : "unknown error"}`);
    return null;
  }
}

/**
 * Uploads the device's saves. The runs still queued are written first, so the file holds them. The request names the revision the device last synced with; when the online save is at
 * another one the server refuses and nothing is uploaded: the result is `conflict`, with what the server holds. `replace` is the player's answer that the online save the question showed may be
 * replaced: the request then names that revision, so an online save that changed after the question is refused like any other.
 * The device's feats and the account's are merged first (feats-run.ts), whatever the save's answer; once the server has taken the file, the device's printed achievements replace the account's set. On success the device stores the new revision, its change marker and the time. It runs alone, like a restore and a get (restore-lock.ts), so no restore changes the tables during the read.
 */
export function upload(user: ExpoSQLiteDatabase, io: AccountIo, replace?: Answered): Promise<UploadResult> {
  return exclusively(() => uploadAlone(user, io, replace));
}

/** The upload for a caller that already holds the lock (the automatic upload, which holds it across its whole read). */
export async function uploadAlone(user: ExpoSQLiteDatabase, io: AccountIo, replace?: Answered): Promise<UploadResult> {
  flushRuns();
  const stored = await io.tokens.read();
  // The feats go first, so the file holds the account's too, and an empty device still takes them.
  await syncFeats(user, io);
  const change = readDeviceChange(user);
  // An empty device never replaces an online save, with a question or without: its database holds nothing a player could want online.
  if (!change.hasSaves) return { kind: "failed", say: failed(noSavesToUpload(io.place)) };
  const bytes = await fileOf(user);
  if (!bytes) return { kind: "failed", say: failed("Your saves could not be read for the upload.") };
  const result = await putOnline(io, bytes, { base: replace?.asked === true ? replace.seen : stored.revision, changedAt: change.changedAt ?? io.now() });
  if (result.ok) {
    // The device's save is now the online save: its printed achievements replace the account's set (feats-run.ts).
    await syncFeats(user, io, { withTicks: true });
    await io.tokens.merge({ revision: result.value.revision, marker: change.marker, uploadedAt: io.now() });
    return { kind: "done", say: said(wordsNow().acctUploaded), online: result.value };
  }
  const { reason, retryAfter, online } = result.refusal;
  if (reason === "conflict") return { kind: "conflict", say: failed(replace ? wordsNow().acctChangedAgain : refusalText(reason)), online: online ?? null };
  return { kind: "failed", say: failed(refusalText(reason, retryAfter)) };
}

// The web app keeps its own settings row through a restore whose file has none, as settings/web/backup-run.ts does; the desktop keeps nothing of it, and neither does the phone.
function restoreFile(user: ExpoSQLiteDatabase, bytes: Uint8Array): Promise<RestoreResult> {
  return webAppBuild() ? restoreKeepingWebRow(user, bytes, webPrefsStore.getState().prefs) : restoreBackup(user, bytes);
}

/**
 * Gets the online save and puts it over the device's saves, through the checks of a file restore. Without the player's answer nothing is fetched or changed, and if the online save is no longer
 * the one the answer's question showed (`seen`) nothing is changed either. The runs still queued are
 * written first, into the database the restore replaces. The device's feats are kept through the restore and merged with the account's (feats-run.ts). On success the device stores the revision it now has and its change marker, and the app starts again (`io.reload`).
 */
export function get(user: ExpoSQLiteDatabase, io: AccountIo, answered: Answered): Promise<GetResult> {
  return exclusively(() => getAlone(user, io, answered));
}

async function getAlone(user: ExpoSQLiteDatabase, io: AccountIo, answered: Answered): Promise<GetResult> {
  if (answered.asked !== true) return { kind: "failed", say: failed(wordsNow().acctNotAsked) };
  const file = await downloadOnline(io);
  if (!file.ok) return { kind: "failed", say: failed(refusalText(file.refusal.reason, file.refusal.retryAfter)) };
  // The question showed one online save: when another device uploaded since, the file that came is not the one the player saw, and nothing is restored (the same check an upload makes with `base`).
  if (file.value.revision !== answered.seen) return { kind: "failed", say: failed(wordsNow().acctChangedAgain) };
  if (!hasSqliteHeader(file.value.bytes)) return { kind: "failed", say: failed(REFUSALS.notDatabase) };
  flushRuns();
  // The restore replaces the device's feats with the file's: the device's own go back in after it, so no feat earned here is lost to the save the player chose.
  const kept = shareableFeats(user);
  const restored = await restoreFile(user, file.value.bytes);
  if (!restored.ok) return { kind: "failed", say: failed(REFUSALS[restored.reason]) };
  takeFeats(user, kept);
  // The restore merged the file's printed rows into the device's, as it merged its feats (settings/web/backup-db.ts, `mergeFeats`); the union the device now holds replaces the account's set (feats-run.ts).
  await syncFeats(user, io, { withTicks: true });
  await io.tokens.merge({ revision: file.value.revision, marker: readDeviceChange(user).marker });
  io.reload();
  return { kind: "done", say: said(wordsNow().acctRestored) };
}
