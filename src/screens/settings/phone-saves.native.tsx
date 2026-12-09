// The Saves page of Settings on a phone and a tablet (docs/brief.md, Persistence and shipping; user decision, 2026-11-23): Back up and Restore, in the words of the web's page, with the
// file the web and the desktop make (web/backup-group.tsx is their page), so a game moves between every client. Restore asks in place before it replaces anything. The Online save group (online-save/group.tsx) stands under them.
import { useState } from "react";
import { View } from "react-native";

import { SettingChoice } from "../../play/chrome/setting-row";
import { useDatabases } from "../data/databases";
import { AskInPlace } from "../kit/ask-in-place";
import { Label, SecondaryButton, TextButton } from "../kit/chrome";
// A phone-only file with no web sibling, so it is named whole.
import { OnlineSave } from "./online-save/group";
import { guardFileRestore } from "./online-save/restore";
import { PHONE_IO } from "./phone-backup-io.native";
import { backUp, pickBackup, restore, type Picked, type Say } from "./phone-backup-run";

const BACKUP_LINE = "Saves your campaigns, games, decks and runs to one file, wherever you choose.";
const RESTORE_LINE = "Replaces everything on this device, settings included, with a backup file.";

export function PhoneSaves() {
  const { user } = useDatabases();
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
    <View testID="app-settings-saves">
      <SettingChoice title="Back up" detail={BACKUP_LINE} testID="app-settings-backup">
        {/* Make a backup is the page's main action, so it is the kit's secondary button; Choose a backup file stays a quiet text button. */}
        <View className="items-start">
          <SecondaryButton label="Make a backup" testID="app-settings-backup-make" accessibilityHint="Makes a backup file and asks where to put it" disabled={busy} onPress={onBackUp} />
        </View>
      </SettingChoice>
      <SettingChoice title="Restore" detail={RESTORE_LINE} testID="app-settings-backup-restore-row">
        {picked ? (
          <AskInPlace
            testID="app-settings-backup-ask"
            sentence={`Replace everything on this device with ${picked.name}?`}
            confirm={{ label: "Replace", testID: "app-settings-backup-confirm", accessibilityLabel: `Replace everything on this device with ${picked.name}`, onPress: onRestore }}
            keep={{ testID: "app-settings-backup-keep", accessibilityLabel: "Keep what is on this device", onPress: () => setPicked(null) }}
          />
        ) : (
          <View className="-mx-3 items-start">
            <TextButton label="Choose a backup file" tone="accent" testID="app-settings-backup-choose" accessibilityHint="Opens your file picker" disabled={busy} onPress={onPick} />
          </View>
        )}
      </SettingChoice>
      {said ? (
        <Label testID="app-settings-backup-said" tone={said.failed ? "danger" : "muted"}>
          {said.text}
        </Label>
      ) : null}
      <OnlineSave />
    </View>
  );
}
