// The Storage page of the phone and the desktop app (docs/design-system.md, Pictures on this device): the fan-made pictures only, since every official picture is in the app. A Fan-made group with each publisher's
// row (its size, Download, Pause, Resume, Remove) and the line a stopped download leaves. Nothing downloads until the player taps Download, and only for a publisher with a set on in the Collection; Remove deletes
// the files and works with every set off (images/fan-made/run.ts). The web app's page is web/storage-page.tsx.
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useStore } from "zustand";

import { useUiScale } from "../../ui/ui-scale";
import { openFanMadeCollection } from "../collection/open";
import { collectionStore } from "../collection/store";
import { FAN_MADE_FILES } from "../images/fan-made/list";
import { countOf, heldBytesOf, publishersOf } from "../images/fan-made/plan";
import { IDLE, type FanMade } from "../images/fan-made/run";
import { fanMadeQueue } from "../images/fan-made/session";
import { FAILURE_LINE, NO_FAN_MADE_NOTE, OFFICIAL_NOTE, SET_OFF_LINE } from "../images/fan-made/words";
import type { RowCount } from "../images/storage/rows";
import { GROUP_NAME, publisherNames, type Freed } from "../images/storage/words";
import { Label } from "../kit/chrome";
import { StorageGroup } from "./storage-group";
import { StorageRow } from "./storage-row";

const PUBLISHERS = publishersOf(FAN_MADE_FILES);
const GROUP = "fan-made";

export function FanMadeStoragePage() {
  if (!fanMadeQueue) return null;
  return <Page queue={fanMadeQueue} />;
}

function Page({ queue }: { queue: FanMade }) {
  const s = useUiScale();
  const router = useRouter();
  const held = useStore(queue.store, (state) => state.held);
  const runs = useStore(queue.store, (state) => state.runs);
  const on = useStore(collectionStore, (state) => state.publishersOn);
  // The row whose Remove question is open (a publisher's id, or the group's), with what it frees.
  const [asking, setAsking] = useState<{ id: string; freed: Freed } | null>(null);
  const bytes = heldBytesOf(held);
  const counts: RowCount[] = PUBLISHERS.map((publisher) => countOf(FAN_MADE_FILES, publisher, held));

  const publisherRow = (count: RowCount) => {
    const run = runs[count.id] ?? IDLE;
    const name = publisherNames([count.id])[0] ?? count.id;
    const offered = on.has(count.id);
    const failure = run.failure;
    return (
      <View key={count.id} style={{ gap: 4 * s }}>
        <StorageRow
          row={count}
          name={name}
          what={{ kind: "campaign", name }}
          keep={run.running ? "kept" : run.paused ? "stopped" : "none"}
          busy={run.running}
          everything={false}
          offered={offered}
          why={offered ? null : SET_OFF_LINE}
          onOpenCollection={offered ? undefined : () => openFanMadeCollection((href) => router.push(href))}
          asking={asking?.id === count.id ? asking.freed : null}
          onStart={() => void queue.start(count.id)}
          onResume={() => void queue.start(count.id)}
          onStop={() => queue.pause(count.id)}
          onAsk={() => setAsking({ id: count.id, freed: { bytes: count.heldBytes, held: count.held > 0 } })}
          onConfirm={() => {
            setAsking(null);
            void queue.remove(count.id);
          }}
          onKeep={() => setAsking(null)}
        />
        {failure ? (
          <Label tone="danger" testID={`pictures-failure-${count.id}`}>
            {FAILURE_LINE[failure]}
          </Label>
        ) : null}
      </View>
    );
  };

  return (
    <View testID="app-settings-storage" style={{ gap: 4 * s }}>
      <Label testID="fan-made-storage-note">{bytes === 0 ? NO_FAN_MADE_NOTE : OFFICIAL_NOTE}</Label>
      <StorageGroup
        id="fan-made"
        title={GROUP_NAME[GROUP]}
        what={{ kind: "group", name: GROUP }}
        bytes={bytes}
        removable={held.size > 0}
        stops={false}
        asking={asking?.id === GROUP ? asking.freed : null}
        onAsk={() => setAsking({ id: GROUP, freed: { bytes, held: held.size > 0 } })}
        onConfirm={() => {
          setAsking(null);
          void queue.remove(null);
        }}
        onKeep={() => setAsking(null)}
      >
        {counts.map(publisherRow)}
      </StorageGroup>
    </View>
  );
}
