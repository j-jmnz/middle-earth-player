// What a restore of the device's saves holds back (docs/architecture.md, Accounts, The automatic upload). A file restore, and getting the online save, replace the tables of `user.db` one after the other
// on the open connection, so a read of the whole file in the middle (the automatic upload, which runs when the app leaves the foreground) would send half a database. They run one at a time
// through `exclusively`, and the automatic upload does nothing while any of them holds or waits (`busy`). A restore from a file also makes the next sync ask (`afterFileRestore`).
import type { AccountIo } from "./io";

let tail: Promise<unknown> = Promise.resolve();
let holders = 0;

/** Whether a restore holds the connection or waits for it. */
export const busy = (): boolean => holders > 0;

/** Runs `work` after the work before it, alone. */
export function exclusively<T>(work: () => Promise<T>): Promise<T> {
  holders += 1;
  const result = tail.then(work);
  const release = (): void => void (holders -= 1);
  tail = result.then(release, release);
  return result;
}

/**
 * After a restore from a file the device's saves are the file's, not what it last synced: the stored revision and marker go, so the next comparison reads "both changed" (or the online save
 * as the latest, for an empty file), asks the player and uploads nothing on its own. Nothing is stored for a player who is not signed in.
 */
export async function afterFileRestore(io: AccountIo): Promise<void> {
  if ((await io.tokens.read()).token) await io.tokens.merge({ revision: null, marker: null });
}
