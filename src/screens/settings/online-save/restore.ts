// What a restore from a file does for the online save, for the two Saves pages (web/backup-group.tsx, phone-saves.native.tsx): it runs alone, so no automatic upload reads the database in the
// middle of it, and before it the sync state is cleared so the next sync asks (account/restore-lock.ts). While the account server is not live it is the restore and nothing else.
import { deviceIo } from "../../account/device-io";
import { accountLive } from "../../account/host";
import { beforeFileRestore, exclusively } from "../../account/restore-lock";
import { failed, type Say } from "../../account/words";
import { REFUSALS } from "../web/backup-file";

// A throw (the token store, the restore) becomes a sentence, so the page that awaits it never stays busy.
const settled = (work: () => Promise<Say>): Promise<Say> => work().catch(() => failed(REFUSALS.failed));

/** `work` gets the step to run before the restore, which returns the sentence to add to the success line; undefined while the account server is not live. It never throws. */
export function guardFileRestore(work: (beforeRestore: (() => Promise<string | null>) | undefined) => Promise<Say>, live?: boolean): Promise<Say> {
  if (!accountLive(live)) return settled(() => work(undefined));
  return settled(() => exclusively(() => work(() => beforeFileRestore(deviceIo()))));
}
