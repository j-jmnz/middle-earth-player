// The Storage page of Settings in the web app (docs/design-system.md, Pictures on this device): what the downloads weigh on this device by kind, how card pictures download, and a row for
// every campaign, the deck cards, the music and the rules booklets, with Remove. Settings only manages: no player has to come here to get pictures. Remove deletes the files no other kept
// group uses and never a save or a deck (images/web/remove.ts); the backup is Saves' (backup-group.tsx).
import { useState } from "react";
import { View } from "react-native";

import { Segmented } from "../../../ui/segmented";
import { useUiScale } from "../../../ui/ui-scale";
import { SettingChoice } from "../../../play/chrome/setting-row";
import { campaignOf } from "../../data/campaign-data";
import { campaignsToList, freedBy, freedByAll, removeEverything, removeGroups, resumeGroup, setMode, startGroup, stopGroup } from "../../images/web/controller";
import { useBusyNow, useEverything, useNoRoomNow, usePicturePrefs } from "../../images/web/hooks";
import { BOOKLETS_GROUP, campaignGroup, MUSIC_GROUP, sizeWords } from "../../images/web/plan";
import { DECKS_ROW, groupsOf, keepOf, shareTotal, type RowCount } from "../../images/web/rows";
import type { Mode } from "../../images/web/state";
import { useCounted } from "../../images/web/storage-hooks";
import { BOOKLETS_NAME, DECKS_NAME, DECKS_NOTE, MODE_LINE, MODE_SHORT, MODE_TITLE, modeNote, MUSIC_NAME, NO_ROOM_LINE, REMOVE_ALL, removeAllLine, removeLabels, type Freed, type Removed } from "../../images/web/words";
import { Label, ProgressBar, Section, TextButton } from "../../kit/chrome";
import { RemoveAsk, StorageRow } from "./storage-row";
import { StorageTotal } from "./storage-total";

const MODES: readonly Mode[] = ["play", "everything", "ask"];
const ALL = "all";

// The rows under Other downloads, in order, with what each one's Remove names.
const OTHERS: readonly { id: string; name: string; note?: string; what: Removed }[] = [
  { id: DECKS_ROW, name: DECKS_NAME, note: DECKS_NOTE, what: { kind: "decks" } },
  { id: MUSIC_GROUP, name: MUSIC_NAME, what: { kind: "music" } },
  { id: BOOKLETS_GROUP, name: BOOKLETS_NAME, what: { kind: "booklets" } },
];

export function StoragePage() {
  const s = useUiScale();
  const prefs = usePicturePrefs();
  const everything = useEverything();
  const busy = useBusyNow();
  const noRoom = useNoRoomNow();
  const campaigns = campaignsToList();
  const { rows, shares } = useCounted(campaigns);
  // The row whose Remove question is open, with what the question says it frees (worked out when it opens).
  const [asking, setAsking] = useState<{ id: string; freed: Freed } | null>(null);
  const on = prefs.mode === "everything";
  const progress = everything.progress;
  const downloading = on && progress.held < progress.total;
  const total = shareTotal(shares);
  // Download everything's share is counted by size, as the rows' are: what the device holds of what everything weighs. By files while the sizes are not known.
  const sized = everything.bytes > 0;
  const percent = sized ? Math.min(100, Math.floor((total * 100) / everything.bytes)) : progress.percent;

  // A campaign's row is named by the campaign's id and its group by `campaign:<id>`; every other row's id is its group's, or the decks' groups.
  const row = (count: RowCount, name: string, what: Removed, note?: string) => {
    const group = campaigns.includes(count.id) ? campaignGroup(count.id) : count.id;
    const groups = () => groupsOf(group, prefs.entries);
    return (
      <StorageRow
        key={count.id}
        row={count}
        name={name}
        note={note}
        what={what}
        keep={keepOf(group, prefs.entries)}
        busy={busy}
        everything={on}
        asking={asking?.id === count.id ? asking.freed : null}
        onStart={() => groups().forEach(startGroup)}
        onResume={() => groups().forEach(resumeGroup)}
        onStop={() => groups().forEach(stopGroup)}
        onAsk={() => setAsking({ id: count.id, freed: { bytes: freedBy(groups()), held: count.held > 0 } })}
        onConfirm={() => {
          setAsking(null);
          void removeGroups(groups());
        }}
        onKeep={() => setAsking(null)}
      />
    );
  };
  // A campaign this build packs no picture of has nothing to download, so it is no row.
  const campaignRows = rows.filter((each) => campaigns.includes(each.id) && each.total > 0).map((each) => row(each, campaignOf(each.id)?.name ?? each.id, { kind: "campaign", name: campaignOf(each.id)?.name ?? each.id }));
  const others = OTHERS.flatMap((other) => {
    const count = rows.find((each) => each.id === other.id);
    return count ? [row(count, other.name, other.what, other.note)] : [];
  });

  return (
    <View testID="app-settings-storage" style={{ gap: 4 * s }}>
      <StorageTotal shares={shares} />
      <Section title="Downloads" className="mt-4" />
      <SettingChoice title={MODE_TITLE} detail={MODE_LINE} testID="app-settings-pictures-mode">
        <Segmented options={MODES} value={prefs.mode} onChange={setMode} words={MODE_SHORT} testIDPrefix="pictures-mode" accessibilityLabel={MODE_TITLE} stretch />
        <Label testID="pictures-mode-note">{modeNote(prefs.mode, everything.listed ? everything.bytes : null)}</Label>
      </SettingChoice>
      {on ? (
        <View testID="pictures-everything" className="gap-1" style={{ paddingVertical: 6 * s }}>
          <Label>{downloading ? `Downloading everything: ${percent}%, ${sizeWords(everything.bytes)} in all` : `Everything is on this device: ${sizeWords(everything.bytes)}`}</Label>
          <ProgressBar value={sized ? total : progress.held} max={sized ? everything.bytes : progress.total} />
        </View>
      ) : null}
      {noRoom ? (
        <Label tone="danger" testID="pictures-no-room">
          {NO_ROOM_LINE}
        </Label>
      ) : null}
      {campaignRows.length > 0 ? <Section title="Campaigns" className="mt-4" /> : null}
      {campaignRows}
      {/* Waits for the Italian card pictures, which are opt-in only: no mode starts a language's download, Download everything included. */}
      {/*
      <Section title="Card pictures by language" className="mt-4" />
      <LanguageRow name="English" state="Included" />
      <StorageRow row={italian} name="Italiano" what={{ kind: "language", name: "Italian" }} onStart={() => startGroup("language:it")} ... />
      */}
      {others.length > 0 ? <Section title="Other downloads" className="mt-4" /> : null}
      {others}
      <View testID={`pictures-row-${ALL}`} className="min-h-touch" style={{ paddingVertical: 6 * s, marginTop: 12 * s, gap: 4 * s }}>
        <View className="-mx-3 items-start">
          <TextButton label={REMOVE_ALL} tone="muted" testID="pictures-remove-all" accessibilityLabel={removeLabels({ kind: "all" }).confirm} disabled={total === 0} onPress={() => setAsking({ id: ALL, freed: { bytes: freedByAll(), held: total > 0 } })} />
        </View>
        <Label testID="pictures-all-line">{removeAllLine(total)}</Label>
        {asking?.id === ALL ? (
          <RemoveAsk
            id={ALL}
            what={{ kind: "all" }}
            freed={asking.freed}
            stops={on}
            onConfirm={() => {
              setAsking(null);
              void removeEverything();
            }}
            onKeep={() => setAsking(null)}
          />
        ) : null}
      </View>
    </View>
  );
}
