// The official pictures on the Storage page of a phone or desktop build that downloads them (docs/design-system.md, Pictures on this device): the Official group with one row for every official picture, its
// state, its size, Download, Pause or Resume, Remove with its question in place, and the line a stopped download leaves. Download, Pause and Remove also keep the player's answer (images/official/session.ts),
// so the app fetches by itself at a launch only while the last choice was a download. No count shows until the launch scan has read the folder.
import { useState } from "react";
import { View } from "react-native";
import { useStore } from "zustand";

import { useUiScale } from "../../ui/ui-scale";
import { countOf } from "../images/fan-made/plan";
import { IDLE, type FanMade } from "../images/fan-made/run";
import { READING_LINE } from "../images/fan-made/words";
import { OFFICIAL } from "../images/official/files";
import { OFFICIAL_QUEUE_FILES, downloadOfficial, pauseOfficial, removeOfficial } from "../images/official/session";
import { OFFICIAL_ROW_NAME, REMOVE_ALSO, failureLine } from "../images/official/words";
import { GROUP_NAME, type Freed } from "../images/storage/words";
import { Label } from "../kit/chrome";
import { StorageGroup } from "./storage-group";
import { StorageRow } from "./storage-row";

const GROUP = "official";

export function OfficialStorage({ queue }: { queue: FanMade }) {
  const s = useUiScale();
  const scanned = useStore(queue.store, (state) => state.scanned);
  const held = useStore(queue.store, (state) => state.held);
  const run = useStore(queue.store, (state) => state.runs[OFFICIAL] ?? IDLE);
  // What the open Remove question says it frees, or null while it is closed.
  const [asking, setAsking] = useState<Freed | null>(null);
  if (!scanned) return <Label testID="official-storage-reading">{READING_LINE}</Label>;
  const count = countOf(OFFICIAL_QUEUE_FILES, OFFICIAL, held);
  return (
    // The row carries the Remove, so the group's heading has none.
    <StorageGroup id={GROUP} title={GROUP_NAME[GROUP]} what={{ kind: "group", name: GROUP }} bytes={count.heldBytes} removable={false} stops={false} asking={null} onAsk={() => undefined} onConfirm={() => undefined} onKeep={() => undefined}>
      <View style={{ gap: 4 * s }}>
        <StorageRow
          row={count}
          name={OFFICIAL_ROW_NAME}
          what={{ kind: "group", name: GROUP }}
          keep={run.paused ? "stopped" : run.running ? "kept" : "none"}
          busy={run.running && !run.paused}
          everything={false}
          asking={asking}
          also={REMOVE_ALSO}
          onStart={downloadOfficial}
          onResume={downloadOfficial}
          onStop={pauseOfficial}
          onAsk={() => setAsking({ bytes: count.heldBytes, held: count.held > 0 })}
          onConfirm={() => {
            setAsking(null);
            removeOfficial();
          }}
          onKeep={() => setAsking(null)}
        />
        {run.failure ? (
          <Label tone="danger" testID="pictures-failure-official">
            {failureLine(run.failure)}
          </Label>
        ) : null}
      </View>
    </StorageGroup>
  );
}
