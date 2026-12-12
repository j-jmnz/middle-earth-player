// The Card pictures by language section of the Storage page of the phone and the desktop (docs/design-system.md, Pictures on this device): English, which is included and has no button, then the Italiano row with
// Download, Pause, Resume, Remove, its size, "N of M pictures" and the line a stopped download leaves. A held Italian picture is drawn in place of the English one and Remove brings the English back, so the row is the
// only control. Nothing downloads until the player taps Download; no mode and no other download starts it (images/language/session.ts). No count shows until the launch scan has read the folder.
import { useState } from "react";
import { View } from "react-native";
import { useStore } from "zustand";

import { Text } from "../../ui/text";
import { useUiScale } from "../../ui/ui-scale";
import { useWords } from "../../ui/words";
import { countOf } from "../images/fan-made/plan";
import { IDLE, type FanMade } from "../images/fan-made/run";
import { ITALIAN } from "../images/language/files";
import { ITALIAN_QUEUE_FILES, downloadItalian, pauseItalian, removeItalian } from "../images/language/session";
import { failureLine } from "../images/language/words";
import type { Freed } from "../images/storage/words";
import { Label } from "../kit/chrome";
import { StorageGroup } from "./storage-group";
import { StorageRow } from "./storage-row";

export function LanguageStorage({ queue }: { queue: FanMade }) {
  const s = useUiScale();
  const w = useWords();
  const scanned = useStore(queue.store, (state) => state.scanned);
  const held = useStore(queue.store, (state) => state.held);
  const run = useStore(queue.store, (state) => state.runs[ITALIAN] ?? IDLE);
  // What the open Remove question says it frees, or null while it is closed.
  const [asking, setAsking] = useState<Freed | null>(null);
  if (!scanned) return <Label testID="language-storage-reading">{w.storageReading}</Label>;
  const count = countOf(ITALIAN_QUEUE_FILES, ITALIAN, held);
  return (
    // The Italiano row carries the Remove, so the section's heading has none.
    <StorageGroup id="language" title={w.languageGroupTitle} what={{ kind: "group", name: "Italian" }} bytes={count.heldBytes} removable={false} stops={false} asking={null} onAsk={() => undefined} onConfirm={() => undefined} onKeep={() => undefined}>
      <Label testID="language-storage-note">{w.languageNote}</Label>
      <View testID="pictures-row-english" className="min-h-touch flex-row flex-wrap items-center justify-between" style={{ paddingVertical: 6 * s, columnGap: 12 * s }}>
        <Text className="shrink text-body font-semibold text-bone">{w.languageEnglishName}</Text>
        <Label testID="pictures-state-english" tone="bone">
          {w.languageEnglishState}
        </Label>
      </View>
      <View style={{ gap: 4 * s }}>
        <StorageRow
          row={count}
          name={w.languageItalianName}
          what={{ kind: "group", name: "Italian" }}
          keep={run.paused ? "stopped" : run.running ? "kept" : "none"}
          busy={run.running && !run.paused}
          everything={false}
          asking={asking}
          also={w.languageRemoveAlso}
          onStart={downloadItalian}
          onResume={downloadItalian}
          onStop={pauseItalian}
          onAsk={() => setAsking({ bytes: count.heldBytes, held: count.held > 0 })}
          onConfirm={() => {
            setAsking(null);
            void removeItalian();
          }}
          onKeep={() => setAsking(null)}
        />
        {run.failure ? (
          <Label tone="danger" testID="pictures-failure-language">
            {failureLine(run.failure, w)}
          </Label>
        ) : null}
      </View>
    </StorageGroup>
  );
}
