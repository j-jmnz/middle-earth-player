// One fan-made publisher's pictures as a Storage row (docs/design-system.md, Pictures on this device): its state, its size, Download, Pause or Resume, Remove with its question in place, and the line a stopped
// download leaves. The phone's and the desktop app's Storage page lists one for each publisher, and the Scenarios tab puts one inside each source's fold, so a player downloads there too. No set needs to be on in
// the Collection (images/fan-made/run.ts).
import { useState } from "react";
import { View } from "react-native";
import { useStore } from "zustand";

import { useUiScale } from "../../ui/ui-scale";
import { useWords } from "../../ui/words";
import { publisherName } from "../data/fan-made";
import { FAN_MADE_FILES } from "../images/fan-made/list";
import { countOf } from "../images/fan-made/plan";
import { IDLE, type FanMade } from "../images/fan-made/run";
import { failureLine } from "../images/fan-made/words";
import type { Freed } from "../images/storage/words";
import { Label } from "../kit/chrome";
import { StorageRow } from "./storage-row";

// `reason`: a line of its own under the size (the Scenarios tab's says the pictures are not on the device yet).
export function FanMadePublisherRow({ queue, publisher, name, covers, reason }: { queue: FanMade; publisher: string; name?: string; covers?: string; reason?: string | null }) {
  const s = useUiScale();
  const w = useWords();
  const held = useStore(queue.store, (state) => state.held);
  const run = useStore(queue.store, (state) => state.runs[publisher] ?? IDLE);
  // What the open Remove question says it frees, or null while it is closed.
  const [asking, setAsking] = useState<Freed | null>(null);
  const count = countOf(FAN_MADE_FILES, publisher, held);
  const publisherWords = publisherName(publisher);
  return (
    <View style={{ gap: 4 * s }}>
      <StorageRow
        row={count}
        name={name ?? publisherWords}
        covers={covers}
        reason={reason}
        what={{ kind: "campaign", name: publisherWords }}
        keep={run.paused ? "stopped" : run.running ? "kept" : "none"}
        busy={run.running && !run.paused}
        everything={false}
        asking={asking}
        onStart={() => void queue.start(publisher)}
        onResume={() => void queue.start(publisher)}
        onStop={() => queue.pause(publisher)}
        onAsk={() => setAsking({ bytes: count.heldBytes, held: count.held > 0 })}
        onConfirm={() => {
          setAsking(null);
          void queue.remove(publisher);
        }}
        onKeep={() => setAsking(null)}
      />
      {run.failure ? (
        <Label tone="danger" testID={`pictures-failure-${publisher}`}>
          {failureLine(run.failure, count.held > 0, w)}
        </Label>
      ) : null}
    </View>
  );
}
