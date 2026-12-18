// The Backup file section of both Saves pages (web/backup-group.tsx, phone-saves.native.tsx; docs/design-system.md, Settings): the page's only section while the account server is off, and the one under the
// Online save section when it is on. Make a backup and Restore as two secondary buttons side by side, one muted line under them, the last backup's time where the page keeps one, and the sentence a backup
// or a restore left. Restore opens the file chooser; a picked file asks in place before it replaces anything (ask-in-place.tsx), and the question stands where the two buttons were.
import { AskInPlace } from "../kit/ask-in-place";
import { ButtonPair, Label, SecondaryButton, TitledSection } from "../kit/chrome";
import { useWords } from "../../ui/words";

type Props = {
  /** Where the saves are, as the page names it: "this computer" or "this device". */
  place: string;
  /** What a screen reader hears after Make a backup: the web downloads a file, the phone asks where to put it. */
  makeHint: string;
  /** The last backup's time, for the web app, which stores one (browser/prefs.ts); null where the page keeps none. */
  timeLine: string | null;
  busy: boolean;
  /** The file Restore asks about, or null. */
  picked: { name: string } | null;
  said: { text: string; failed: boolean } | null;
  onBackUp: () => void;
  onPick: () => void;
  onRestore: () => void;
  onKeep: () => void;
};

export function BackupPanel({ place, makeHint, timeLine, busy, picked, said, onBackUp, onPick, onRestore, onKeep }: Props) {
  const w = useWords();
  return (
    <TitledSection title={w.backupTitle} testID="app-settings-backup">
      {picked ? (
        <AskInPlace
          testID="app-settings-backup-ask"
          sentence={w.backupReplaceAsk({ place, name: picked.name })}
          confirm={{ label: w.backupReplace, testID: "app-settings-backup-confirm", accessibilityLabel: w.a11yReplaceEverything({ place, name: picked.name }), onPress: onRestore }}
          keep={{ testID: "app-settings-backup-keep", accessibilityLabel: w.a11yKeepOnPlace({ place }), onPress: onKeep }}
        />
      ) : (
        <ButtonPair>
          <SecondaryButton label={w.backupMake} tone="bone" testID="app-settings-backup-make" accessibilityHint={makeHint} disabled={busy} onPress={onBackUp} />
          <SecondaryButton label={w.backupRestore} tone="bone" testID="app-settings-backup-choose" accessibilityHint={w.a11yOpensFilePicker} disabled={busy} onPress={onPick} />
        </ButtonPair>
      )}
      <Label>{w.backupNote({ place })}</Label>
      {timeLine ? <Label testID="app-settings-backup-time">{timeLine}</Label> : null}
      {said ? (
        <Label testID="app-settings-backup-said" tone={said.failed ? "danger" : "muted"}>
          {said.text}
        </Label>
      ) : null}
    </TitledSection>
  );
}
