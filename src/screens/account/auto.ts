// The automatic upload (docs/architecture.md, Accounts): with the Upload automatically switch on and a session stored, one run reads the device's change
// and the online save, and uploads only when the device changed and the online save did not, and only when the last upload is older than the interval. In any other state it only exchanges the feats (feats-run.ts), so it never replaces what another device uploaded. It never passes `replace`, never gets the online save, and says nothing on a failure: the next run tries again. A 401 ends the
// session as every call does (api.ts), which the Saves page alone says. With the switch off or no token it reads the one stored record and makes no request.
import type { ExpoSQLiteDatabase } from "drizzle-orm/expo-sqlite";

import { readOnline } from "./api";
import { readDeviceChange } from "./device-change";
import { busy, exclusively } from "./restore-lock";
import type { AccountIo } from "./io";
import { syncFeats } from "./feats-run";
import { compareLatest } from "./latest";
import { uploadAlone } from "./sync-run";

/** The shortest time between two automatic uploads. The server allows a few dozen an hour (accounts/limits.ts, RATES); this keeps far under it. */
export const AUTO_INTERVAL_MS = 30 * 60 * 1000;

/** What a run did, for the tests; the app reads none of it. */
export type AutoOutcome = "off" | "signed-out" | "recent" | "idle" | "feats" | "busy" | "uploaded" | "conflict" | "failed";

async function run(user: ExpoSQLiteDatabase, io: AccountIo): Promise<AutoOutcome> {
  const stored = await io.tokens.read();
  if (!stored.auto) return "off";
  const now = io.now();
  if (!stored.token || (stored.expiresAt !== null && stored.expiresAt <= now)) return "signed-out";
  if (stored.uploadedAt !== null && now - stored.uploadedAt < AUTO_INTERVAL_MS) return "recent";
  const change = readDeviceChange(user, stored.marker);
  const online = await readOnline(io);
  if (!online.ok) return "failed";
  const latest = compareLatest({ deviceChangedAt: change.changedAt, syncedRevision: stored.revision, syncedMarker: stored.marker, marker: change.marker, hasSaves: change.hasSaves, online: online.value.save });
  // The saves need no upload: the feats still meet the account's (a device that did not change, or one the online save is ahead of, never gets them any other way).
  if (latest.state !== "device" || !change.hasSaves) {
    if (stored.featsAt !== null && now - stored.featsAt < AUTO_INTERVAL_MS) return "idle";
    return (await syncFeats(user, io)) ? "feats" : "idle";
  }
  const result = await uploadAlone(user, io);
  return result.kind === "done" ? "uploaded" : result.kind === "conflict" ? "conflict" : "failed";
}

/** One automatic upload, if it is due. Never throws and never asks the player anything. */
export async function autoUpload(user: ExpoSQLiteDatabase, io: AccountIo): Promise<AutoOutcome> {
  try {
    // A restore replaces the tables one after the other: the upload waits for the next run rather than send half a database.
    if (busy()) return "busy";
    // The run holds the connection while it reads the whole file, so a restore that starts meanwhile waits for it.
    return await exclusively(() => run(user, io));
  } catch {
    return "failed";
  }
}
