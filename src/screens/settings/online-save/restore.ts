// What a restore from a file does for the online save, for the two Saves pages (web/backup-group.tsx, phone-saves.native.tsx): it runs alone, so no automatic upload reads the database in the
// middle of it, and after it the next sync asks (account/file-restore.ts). While the account server is not live it is the restore and nothing else.
import { afterFileRestore, exclusively } from "../../account/file-restore";
import { deviceIo } from "../../account/device-io";
import { accountLive } from "../../account/host";

/** `work` gets the step to run after an accepted restore, before the app starts again; undefined while the account server is not live. */
export function guardFileRestore<T>(work: (afterRestore: (() => Promise<void>) | undefined) => Promise<T>, live?: boolean): Promise<T> {
  if (!accountLive(live)) return work(undefined);
  return exclusively(() => work(() => afterFileRestore(deviceIo())));
}
