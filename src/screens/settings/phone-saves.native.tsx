// The Saves page of Settings on a phone and a tablet (docs/brief.md, Persistence and shipping; user decision, 2026-11-23): the Backup file section (backup-panel.tsx) in the words of the web's page, with the
// file the web and the desktop make (web/backup-group.tsx is their page), so a game moves between every client. Restore asks in place before it replaces anything. The Online save section stands above it and
// the Account section under it (online-save/group.tsx).
import { useState } from "react";

import { useWords } from "../../ui/words";
import { useDatabases } from "../data/databases";
import { BackupPanel } from "./backup-panel";
// A phone-only file with no web sibling, so it is named whole.
import { SavesPanels } from "./online-save/group";
import { guardFileRestore } from "./online-save/restore";
import { PHONE_IO } from "./phone-backup-io.native";
import { backUp, pickBackup, restore, type Picked, type Say } from "./phone-backup-run";

export function PhoneSaves() {
  const { user } = useDatabases();
  const w = useWords();
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<Say | null>(null);
  const [picked, setPicked] = useState<Picked | null>(null);

  const onBackUp = async () => {
    setBusy(true);
    setSaid(null);
    setSaid(await backUp(user, new Date(), PHONE_IO));
    setBusy(false);
  };
  const onPick = async () => {
    setSaid(null);
    const result = await pickBackup(PHONE_IO);
    if (!result) return;
    if ("bytes" in result) setPicked(result);
    else setSaid(result);
  };
  const onRestore = async () => {
    const file = picked;
    if (!file) return;
    setBusy(true);
    setPicked(null);
    setSaid(await guardFileRestore((beforeRestore) => restore(user, file, PHONE_IO, beforeRestore)));
    setBusy(false);
  };

  return (
    <SavesPanels>
      <BackupPanel place={w.placeDevice} makeHint="Makes a backup file and asks where to put it" timeLine={null} busy={busy} picked={picked} said={said} onBackUp={onBackUp} onPick={onPick} onRestore={onRestore} onKeep={() => setPicked(null)} />
    </SavesPanels>
  );
}
