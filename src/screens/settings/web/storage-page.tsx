// The Storage page of Settings in the web app (docs/design-system.md, Pictures on this device): what the downloads weigh on this device by kind, how card pictures download, and a row for
// every campaign, the deck cards, the music and the rules booklets, with Remove, and the Italian card pictures (language-storage.tsx). Settings only manages: no player has to come here to get pictures. Remove deletes the files no other kept
// group uses and never a save or a deck (images/web/remove.ts); the backup is Saves' (backup-group.tsx).
import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { View } from "react-native";

import { Segmented } from "../../../ui/segmented";
import { useUiScale } from "../../../ui/ui-scale";
import { useWords, type Words } from "../../../ui/words";
import { SettingChoice } from "../../../play/chrome/setting-row";
import { campaignOf } from "../../data/campaign-data";
import { campaignsToList, freedBy, freedByAll, removeEverything, removeFanMade, removeGroups, resumeGroup, setMode, setWhich, startGroup, stopGroup } from "../../images/web/controller";
import { useBusyNow, useEverything, useFanMade, useFanMadeOn, useNoRoomNow, usePicturePrefs, useWhich } from "../../images/web/hooks";
import { BOOKLETS_GROUP, campaignGroup, MUSIC_GROUP, sizeWords } from "../../images/storage/plan";
import { DECKS_ROW, groupCampaigns, groupsOf, keepOf, OFFICIAL_GROUP, shareTotal, type RowCount } from "../../images/storage/rows";
import { languageQueue } from "../../images/language/session";
import { WHICH, type Mode } from "../../images/web/state";
import { useCounted } from "../../images/web/storage-hooks";
import { groupOffered } from "../../images/web/which";
import { groupName, publisherNames, removeLabels, type Freed, type Removed } from "../../images/storage/words";
import { modeNote, modeShort, needsSetOn, noDownloadLine, removeAllLine, whichNote, whichShort } from "../../images/web/words";
import { Label, ProgressBar, Section, TextButton } from "../../kit/chrome";
import { openFanMadeCollection } from "../../collection/open";
import { LanguageStorage } from "../language-storage";
import { StorageGroup } from "../storage-group";
import { RemoveAsk, StorageRow } from "../storage-row";
import { StorageTotal } from "./storage-total";

const MODES: readonly Mode[] = ["play", "everything", "ask"];
const ALL = "all";

// The rows under Other downloads, in order, with what each one's Remove names.
const others = (w: Words): readonly { id: string; name: string; note?: string; what: Removed }[] => [
  { id: DECKS_ROW, name: w.storageDecksName, note: w.storageDecksNote, what: { kind: "decks" } },
  { id: MUSIC_GROUP, name: w.storageMusicName, what: { kind: "music" } },
  { id: BOOKLETS_GROUP, name: w.storageBookletsName, what: { kind: "booklets" } },
];

export function StoragePage() {
  const router = useRouter();
  const s = useUiScale();
  const w = useWords();
  const prefs = usePicturePrefs();
  const everything = useEverything();
  const busy = useBusyNow();
  const noRoom = useNoRoomNow();
  const campaigns = campaignsToList();
  const { rows, shares, groups } = useCounted(campaigns);
  const fanMade = useFanMade();
  // The setting as the queue follows it (Official while the build lists no fan-made picture), and the publishers whose sets count as on (session.ts, `publishersOn`).
  const which = useWhich();
  const fanMadeOn = useFanMadeOn();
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
    // A campaign downloads only where the setting and the Collection allow it; the decks, the music and the booklets always do (the setting is about card pictures of campaigns).
    const origin = fanMade.origins[count.id] ?? null;
    const offered = !campaigns.includes(count.id) || groupOffered(origin, which, fanMadeOn);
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
        everything={on && offered}
        offered={offered}
        why={noDownloadLine(origin, which, fanMadeOn, w)}
        onOpenCollection={needsSetOn(origin, which, fanMadeOn) ? () => openFanMadeCollection((href) => router.push(href)) : undefined}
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
  const campaignCounts = rows.filter((each) => campaigns.includes(each.id) && each.total > 0);
  const campaignRow = (each: RowCount) => row(each, campaignOf(each.id)?.name ?? each.id, { kind: "campaign", name: campaignOf(each.id)?.name ?? each.id });
  const split = fanMade.ids.length > 0 && Object.keys(fanMade.origins).length > 0 ? groupCampaigns(campaignCounts, (id) => fanMade.origins[id] ?? null) : null;
  const campaignRows = campaignCounts.map(campaignRow);
  // A group's Remove all takes the groups of its campaigns; the question counts what that frees now.
  const groupOf = (id: "official" | "fan-made", remove: (ids: readonly string[]) => Promise<void>, counts: readonly RowCount[], bytes: number, children: ReactNode) => {
    const ids = counts.map((each) => campaignGroup(each.id));
    return (
      <StorageGroup
        key={id}
        id={id}
        title={groupName(w, id)}
        what={{ kind: "group", name: id }}
        bytes={bytes}
        removable={bytes > 0 || ids.some((one) => keepOf(one, prefs.entries) !== "none")}
        stops={on}
        asking={asking?.id === id ? asking.freed : null}
        onAsk={() => setAsking({ id, freed: { bytes: freedBy(ids), held: counts.some((each) => each.held > 0) } })}
        onConfirm={() => {
          setAsking(null);
          void remove(ids);
        }}
        onKeep={() => setAsking(null)}
      >
        {children}
      </StorageGroup>
    );
  };
  const fanMadeBytes = split ? split.fanMade.reduce((sum, each) => sum + (groups[each.publisher] ?? 0), 0) : 0;
  const groupRows = split ? (
    <>
      {groupOf("official", removeGroups, split.official, groups[OFFICIAL_GROUP] ?? 0, split.official.map(campaignRow))}
      {groupOf(
        "fan-made",
        removeFanMade,
        split.fanMade.flatMap((each) => each.rows),
        fanMadeBytes,
        split.fanMade.map((each) => (
          <View key={each.publisher} style={{ gap: 4 * s }}>
            <Label testID={`pictures-publisher-${each.publisher}`}>{publisherNames([each.publisher])[0] ?? each.publisher}</Label>
            {each.rows.map(campaignRow)}
          </View>
        )),
      )}
    </>
  ) : null;
  const otherRows = others(w).flatMap((other) => {
    const count = rows.find((each) => each.id === other.id);
    return count ? [row(count, other.name, other.what, other.note)] : [];
  });

  return (
    <View testID="app-settings-storage" style={{ gap: 4 * s }}>
      <StorageTotal shares={shares} />
      <Section title={w.storageDownloads} className="mt-4" />
      <SettingChoice title={w.modeTitle} detail={w.modeLine} testID="app-settings-pictures-mode">
        <Segmented options={MODES} value={prefs.mode} onChange={setMode} words={modeShort(w)} testIDPrefix="pictures-mode" accessibilityLabel={w.modeTitle} stretch />
        <Label testID="pictures-mode-note">{modeNote(prefs.mode, everything.listed ? everything.bytes : null, w)}</Label>
      </SettingChoice>
      {on ? (
        <View testID="pictures-everything" className="gap-1" style={{ paddingVertical: 6 * s }}>
          <Label>{downloading ? w.storageEverythingBusy(percent, sizeWords(everything.bytes, w)) : w.storageEverythingDone(sizeWords(everything.bytes, w))}</Label>
          <ProgressBar value={sized ? total : progress.held} max={sized ? everything.bytes : progress.total} />
        </View>
      ) : null}
      {fanMade.ids.length > 0 ? (
        <SettingChoice title={w.whichTitle} testID="app-settings-pictures-which">
          <Segmented options={WHICH} value={which} onChange={setWhich} words={whichShort(w)} testIDPrefix="pictures-which" accessibilityLabel={w.whichTitle} stretch />
          <Label testID="pictures-which-note">{whichNote(which, publisherNames(fanMade.ids), fanMade.bytes, w)}</Label>
        </SettingChoice>
      ) : null}
      {noRoom ? (
        <Label tone="danger" testID="pictures-no-room">
          {w.noRoomLine}
        </Label>
      ) : null}
      {split ? groupRows : campaignRows.length > 0 ? <Section title={w.storageCampaigns} className="mt-4" /> : null}
      {split ? null : campaignRows}
      {/* Card pictures by language: English is included; the Italian pictures come from the community's own server and only when the player taps Download (no mode starts them, Download everything included). */}
      {languageQueue ? <LanguageStorage queue={languageQueue} /> : null}
      {otherRows.length > 0 ? <Section title={w.storageOther} className="mt-4" /> : null}
      {otherRows}
      <View testID={`pictures-row-${ALL}`} className="min-h-touch" style={{ paddingVertical: 6 * s, marginTop: 12 * s, gap: 4 * s }}>
        <View className="-mx-3 items-start">
          <TextButton label={w.storageRemoveAll} tone="muted" testID="pictures-remove-all" accessibilityLabel={removeLabels({ kind: "all" }).confirm} disabled={total === 0} onPress={() => setAsking({ id: ALL, freed: { bytes: freedByAll(), held: total > 0 } })} />
        </View>
        <Label testID="pictures-all-line">{removeAllLine(total, w)}</Label>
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
