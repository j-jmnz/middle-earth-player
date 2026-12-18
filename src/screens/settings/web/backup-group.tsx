// The Saves page of Settings on the web and the desktop (docs/brief.md, Screens, Settings): the Online save section (online-save/group.tsx), the Backup file section with Make a backup and Restore beside each other, and the Account section when signed in (the web app's downloads are Storage's, storage-page.tsx).
// The phone's page is phone-saves.native.tsx. Restore asks in place before it replaces anything (ask-in-place.tsx) and refuses a file with a sentence that says why (backup-file.ts, REFUSALS).
import { useEffect, useState } from "react";

import { useWords } from "../../../ui/words";
import { useDatabases } from "../../data/databases";
import { savedToStorage } from "../../data/web/saved";
import { useBackedUpAt } from "../../browser/hooks";
import { webPrefsStore } from "../../browser/prefs";
import { backupLine, localTime } from "../../browser/words";
import { webAppBuild } from "../../nav/webapp";
import { clearRestored, peekRestored, restoredLine } from "./backup-note";
import { BackupPanel } from "../backup-panel";
import { SavesPanels } from "../online-save/group";
import { guardFileRestore } from "../online-save/restore";
import { placeWords } from "./where";
import { backUp, pickBackup, restore, type Picked, type Say } from "./backup-run";

// The web app keeps its saves in memory and copies them to storage (src/screens/data/web/memory-databases.ts), so the restored rows are in storage before the page goes.
function reloadPage(): void {
  void savedToStorage().then(() => window.location.reload());
}

export function BackupGroup() {
  const { user } = useDatabases();
  const w = useWords();
  const [busy, setBusy] = useState(false);
  // A restore reloads the page, which loses what it said: the restored file's name was left for this page (backup-note.ts) and is said once.
  const [said, setSaid] = useState<Say | null>(() => {
    const name = peekRestored();
    return name ? { text: restoredLine(name), failed: false } : null;
  });
  const [picked, setPicked] = useState<Picked | null>(null);

  useEffect(() => {
    clearRestored();
  }, []);

  const backedUpAt = useBackedUpAt();
  const onBackUp = async () => {
    setBusy(true);
    setSaid(null);
    const now = new Date();
    // The web app has no system backup, so the page says when the last file was made (browser/prefs.ts). The time is written before the file is, so the file holds its own time and
    // a restore of it brings that time back; a backup that fails puts the old time back.
    const before = webPrefsStore.getState().prefs.backedUpAt;
    if (webAppBuild()) webPrefsStore.getState().update({ backedUpAt: now.getTime() });
    const result = await backUp(user, now);
    if (webAppBuild() && result.failed) webPrefsStore.getState().update({ backedUpAt: before });
    setSaid(result);
    setBusy(false);
  };
  const onPick = async () => {
    setSaid(null);
    const result = await pickBackup();
    if (!result) return;
    if ("bytes" in result) setPicked(result);
    else setSaid(result);
  };
  const onRestore = async () => {
    const file = picked;
    if (!file) return;
    setBusy(true);
    setPicked(null);
    setSaid(await guardFileRestore((beforeRestore) => restore(user, file, reloadPage, beforeRestore)));
    setBusy(false);
  };

  // The Online save section stands first and the Account section last (SavesPanels, online-save/group.tsx); the backup file's section is what stands between them.
  return (
    <SavesPanels>
      <BackupPanel
        place={placeWords(w)}
        makeHint={w.a11yBackupDownloadHint}
        timeLine={webAppBuild() ? backupLine(backedUpAt, localTime, w) : null}
        busy={busy}
        picked={picked}
        said={said}
        onBackUp={onBackUp}
        onPick={onPick}
        onRestore={onRestore}
        onKeep={() => setPicked(null)}
      />
    </SavesPanels>
  );
}
