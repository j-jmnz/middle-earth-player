// What a restore of the device's saves holds back (docs/architecture.md, Accounts, The automatic upload). A file restore, and getting the online save, replace the tables of `user.db` one after the other
// on the open connection, so a read of the whole file in the middle (the automatic upload, which runs when the app leaves the foreground) would send half a database. They run one at a time
// through `exclusively`, as does every upload (the player's and the automatic one), and the automatic upload does nothing while any of them holds or waits (`busy`). A restore from a file also makes the next sync ask (`beforeFileRestore`).
import type { AccountIo } from "./io";
import { wordsNow } from "../../ui/words";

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
 * Before a restore from a file: the stored revision and marker go, so that once the saves are the file's the next comparison reads "both changed" (or the online save as the latest, for an
 * empty file), asks the player and uploads nothing on its own. It runs before the restore, so nothing can leave the old revision beside the new saves. Nothing is stored for a player who is not
 * signed in. Returns the sentence that tells a signed-in player the next sync asks, or null.
 */
export async function beforeFileRestore(io: AccountIo): Promise<string | null> {
  if (!(await io.tokens.read()).token) return null;
  await io.tokens.merge({ revision: null, marker: null });
  return wordsNow().acctAsksNext;
}
