// The Storage page of the phone and the desktop app (docs/design-system.md, Pictures on this device): the official pictures in a build that downloads them (official-storage.tsx; in any other build every official
// picture is in the app and the note says so), then the fan-made pictures, then the Card pictures by language section (language-storage.tsx: English included, the Italiano row). A Fan-made group with each publisher's
// row (the sets it covers, its size, Download, Pause, Resume, Remove) and the line a stopped download leaves. Nothing downloads until the player taps Download; no set needs to be on in the Collection. The row's
// Remove deletes its files, and the group's Remove fan-made, shown when several publishers have a row, deletes them all (images/fan-made/run.ts). No count shows until the launch scan has read the folder. The web
// app's page is web/storage-page.tsx.
import { useState } from "react";
import { View } from "react-native";
import { useStore } from "zustand";

import { useUiScale } from "../../ui/ui-scale";
import { namesWords, setName } from "../data/fan-made";
import { useDatabases } from "../data/databases";
import { FAN_MADE_FILES } from "../images/fan-made/list";
import { heldBytesOf, publishersOf } from "../images/fan-made/plan";
import type { FanMade } from "../images/fan-made/run";
import { fanMadeQueue } from "../images/fan-made/session";
import { OFFICIAL_NOTE, READING_LINE } from "../images/fan-made/words";
import { languageQueue } from "../images/language/session";
import { officialQueue } from "../images/official/session";
import { DOWNLOADS_NOTE } from "../images/official/words";
import { GROUP_NAME, type Freed } from "../images/storage/words";
import { Label } from "../kit/chrome";
import { poolOf } from "../pool/cache";
import { LanguageStorage } from "./language-storage";
import { StorageGroup } from "./storage-group";
import { FanMadePublisherRow } from "./fan-made-publisher-row";
import { OfficialStorage } from "./official-storage";

const PUBLISHERS = publishersOf(FAN_MADE_FILES);
const GROUP = "fan-made";

export function FanMadeStoragePage() {
  const s = useUiScale();
  if (!fanMadeQueue && !officialQueue && !languageQueue) return null;
  return (
    <View testID="app-settings-storage" style={{ gap: 4 * s }}>
      {officialQueue || fanMadeQueue ? <Label testID="fan-made-storage-note">{officialQueue ? DOWNLOADS_NOTE : OFFICIAL_NOTE}</Label> : null}
      {officialQueue ? <OfficialStorage queue={officialQueue} /> : null}
      {fanMadeQueue ? <FanMadeGroup queue={fanMadeQueue} /> : null}
      {languageQueue ? <LanguageStorage queue={languageQueue} /> : null}
    </View>
  );
}

// The names of a publisher's sets, as the Collection says them.
function setsOf(packs: readonly { name: string; publisher: string }[], publisher: string): string {
  return namesWords(packs.filter((pack) => pack.publisher === publisher).map((pack) => setName(pack.name)));
}

function FanMadeGroup({ queue }: { queue: FanMade }) {
  const { catalog } = useDatabases();
  const scanned = useStore(queue.store, (state) => state.scanned);
  const held = useStore(queue.store, (state) => state.held);
  // The group's Remove question, with what it frees, or null while it is closed (each publisher's row keeps its own).
  const [asking, setAsking] = useState<Freed | null>(null);
  const bytes = heldBytesOf(held);
  const packs = poolOf(catalog).fanMade.packs;
  // Each publisher's row has its own Remove beside its Download; the group's Remove fan-made, which takes every publisher's, shows only when there are several.
  const several = PUBLISHERS.length > 1;

  // The Official group above says it is reading where the build has one, so the page says it once.
  if (!scanned) return officialQueue ? null : <Label testID="fan-made-storage-reading">{READING_LINE}</Label>;
  return (
        <StorageGroup
          id="fan-made"
          title={GROUP_NAME[GROUP]}
          what={{ kind: "group", name: GROUP }}
          bytes={bytes}
          removable={several && held.size > 0}
          stops={false}
          asking={asking}
          onAsk={() => setAsking({ bytes, held: held.size > 0 })}
          onConfirm={() => {
            setAsking(null);
            void queue.remove(null);
          }}
          onKeep={() => setAsking(null)}
        >
          {PUBLISHERS.map((publisher) => (
            <FanMadePublisherRow key={publisher} queue={queue} publisher={publisher} covers={setsOf(packs, publisher)} />
          ))}
        </StorageGroup>
  );
}
