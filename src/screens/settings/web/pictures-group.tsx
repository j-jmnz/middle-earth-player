// The Pictures part of the Saves page of Settings in the web app (docs/design-system.md, Pictures on this device): the answer to the first-launch question, the progress of a download of
// everything, and what the device keeps for each campaign, the decks and all, with Remove. Settings only manages: no player has to come here to get pictures. Remove deletes the pictures no other
// kept group uses and never a save or a deck (images/web/controller.ts).
import { useState } from "react";
import { View } from "react-native";

import { Text } from "../../../ui/text";
import { SettingChoice } from "../../../play/chrome/setting-row";
import { campaignOf } from "../../data/campaign-data";
import { campaignsToList, removeEverything, removeGroup, setMode, startGroup, stopGroup } from "../../images/web/controller";
import { useBusyNow, useEverything, useNoRoomNow, usePicturePrefs, useStorageRows, type StorageRow } from "../../images/web/hooks";
import { sizeWords } from "../../images/web/plan";
import { MODE_LABEL, modeNote, NO_ROOM_LINE, REMOVE_ASK, REMOVE_STOPS_EVERYTHING } from "../../images/web/words";
import type { Mode } from "../../images/web/state";
import { AskInPlace } from "../../kit/ask-in-place";
import { Label, ProgressBar, Section, TextButton } from "../../kit/chrome";
// The web variant by name: it adds the note as the choice's hint, a prop the phone's tile (the type of "../../kit/radio-tile") lacks.
import { RadioTile } from "../../kit/radio-tile.canvaskit";

const MODES: readonly Mode[] = ["play", "everything", "ask"];

function ModeChoice({ value, bytes }: { value: Mode; bytes: number | null }) {
  return (
    <View className="gap-2" accessibilityRole="radiogroup" accessibilityLabel="How pictures come">
      {MODES.map((mode) => (
        <RadioTile key={mode} selected={value === mode} testID={`pictures-mode-${mode}`} label={MODE_LABEL[mode]} hint={modeNote(mode, bytes)} onPress={() => setMode(mode)} className="min-h-touch justify-center rounded-item px-4 py-2">
          <Text className={value === mode ? "text-body font-semibold text-bone" : "text-body text-muted"}>{MODE_LABEL[mode]}</Text>
          <Text className="text-label text-muted">{modeNote(mode, bytes)}</Text>
        </RadioTile>
      ))}
    </View>
  );
}

function Row({ row, name, running, kept, onRemove }: { row: StorageRow; name: string; running: boolean; kept: boolean; onRemove: () => void }) {
  const ready = row.total > 0 && row.held === row.total;
  // A campaign nothing of was asked for is listed too, so Only download when I ask has a place to ask.
  const none = row.id !== "decks" && row.held === 0 && !kept;
  const line = none ? "Not downloaded yet." : `${sizeWords(row.bytes)}${ready ? " · Ready offline" : row.total > 0 ? ` · ${row.held} of ${row.total} pictures` : ""}`;
  const campaign = row.id !== "decks";
  return (
    <View testID={`pictures-row-${row.id}`} className="min-h-touch" style={{ paddingVertical: 6 }}>
      <Text className="text-body font-semibold text-bone">{name}</Text>
      <Text className="text-label text-muted">{line}</Text>
      <View className="-mx-3 flex-row flex-wrap">
        {campaign && !ready ? (
          <TextButton
            label={running ? "Stop" : "Download"}
            tone="accent"
            testID={`pictures-${running ? "stop" : "start"}-${row.id}`}
            accessibilityLabel={`${running ? "Stop downloading" : "Download"} the pictures of ${name}`}
            onPress={() => (running ? stopGroup(`campaign:${row.id}`) : startGroup(`campaign:${row.id}`))}
          />
        ) : null}
        {none ? null : <TextButton label="Remove" tone="muted" testID={`pictures-remove-${row.id}`} accessibilityLabel={`Remove the pictures of ${name} from this device`} onPress={onRemove} />}
      </View>
    </View>
  );
}

export function PicturesGroup() {
  const prefs = usePicturePrefs();
  const everything = useEverything();
  const busy = useBusyNow();
  const noRoom = useNoRoomNow();
  const { rows, decks, all } = useStorageRows(campaignsToList());
  const [asking, setAsking] = useState<string | null>(null);
  const confirm = (id: string) => {
    setAsking(null);
    void (id === "all" ? removeEverything() : removeGroup(`campaign:${id}`));
  };
  const deckIds = prefs.entries.filter((entry) => entry.id.startsWith("deck:")).map((entry) => entry.id);
  const removeDecks = async () => {
    for (const id of deckIds) await removeGroup(id);
  };
  const progress = everything.progress;
  const downloading = prefs.mode === "everything" && progress.held < progress.total;
  // A Remove turns Download everything off (controller.ts: removeGroup, removeEverything), and the question says so.
  const stops = prefs.mode === "everything";
  return (
    <View testID="app-settings-pictures" style={{ marginTop: 16 }}>
      <Section title="Pictures" />
      <SettingChoice title="How pictures come" detail="Pictures stay on this device, so the app works offline." testID="app-settings-pictures-mode">
        <ModeChoice value={prefs.mode} bytes={everything.listed ? everything.bytes : null} />
      </SettingChoice>
      {prefs.mode === "everything" ? (
        <View testID="pictures-everything" className="gap-1" style={{ paddingVertical: 6 }}>
          <Label tone="muted">{downloading ? `Downloading everything: ${progress.percent}%, ${sizeWords(everything.bytes)} in all` : `Everything is on this device: ${sizeWords(everything.bytes)}`}</Label>
          <ProgressBar value={progress.held} max={progress.total} />
        </View>
      ) : null}
      {noRoom ? (
        <Label tone="danger" testID="pictures-no-room">
          {NO_ROOM_LINE}
        </Label>
      ) : null}
      {busy && prefs.mode !== "everything" ? <Label tone="muted">Downloading pictures.</Label> : null}
      {rows.map((row) => (
        <View key={row.id}>
          <Row row={row} name={campaignOf(row.id)?.name ?? row.id} running={busy && prefs.entries.some((entry) => entry.id === `campaign:${row.id}` && entry.on) && row.held < row.total} kept={prefs.entries.some((entry) => entry.id === `campaign:${row.id}`)} onRemove={() => setAsking(row.id)} />
          {asking === row.id ? <Ask id={row.id} stops={stops} onConfirm={confirm} onKeep={() => setAsking(null)} /> : null}
        </View>
      ))}
      {decks ? (
        <View>
          <Row row={decks} name="Decks" running={false} kept onRemove={() => setAsking("decks")} />
          {asking === "decks" ? <Ask id="decks" stops={stops} onConfirm={() => { setAsking(null); void removeDecks(); }} onKeep={() => setAsking(null)} /> : null}
        </View>
      ) : null}
      <View testID="pictures-row-all" className="min-h-touch" style={{ paddingVertical: 6 }}>
        <Text className="text-body font-semibold text-bone">All</Text>
        <Text className="text-label text-muted">{`${sizeWords(all)} on this device: pictures, booklets and music`}</Text>
        <View className="-mx-3 items-start">
          <TextButton label="Remove all" tone="muted" testID="pictures-remove-all" accessibilityLabel="Remove every picture, booklet and music loop from this device" disabled={all === 0} onPress={() => setAsking("all")} />
        </View>
        {asking === "all" ? <Ask id="all" stops={stops} onConfirm={confirm} onKeep={() => setAsking(null)} /> : null}
      </View>
    </View>
  );
}

function Ask({ id, stops, onConfirm, onKeep }: { id: string; stops: boolean; onConfirm: (id: string) => void; onKeep: () => void }) {
  return (
    <AskInPlace
      testID={`pictures-ask-${id}`}
      sentence={stops ? `${REMOVE_ASK} ${REMOVE_STOPS_EVERYTHING}` : REMOVE_ASK}
      confirm={{ label: "Remove", testID: `pictures-confirm-${id}`, accessibilityLabel: "Remove these pictures from this device", onPress: () => onConfirm(id) }}
      keep={{ testID: `pictures-keep-${id}`, accessibilityLabel: "Keep the pictures", onPress: onKeep }}
    />
  );
}
