// One row of the web app's Storage page (docs/design-system.md, Pictures on this device): a campaign, the deck cards, the music or the rules booklets. Its name with its state as a label, a bar
// while it is started and not complete, its size, one main button named for the state (Download, Pause, Resume) and a quiet Remove, which asks in place and says the space it frees.
import { View } from "react-native";

import { Text } from "../../../ui/text";
import { useUiScale } from "../../../ui/ui-scale";
import type { Keep } from "../../images/web/plan";
import { barShows, mainAction, rowPercent, rowState, sizeLine, stateLabel, type RowCount, type RowState } from "../../images/web/rows";
import { actionLabel, removeAsk, removeLabels, type Removed } from "../../images/web/words";
import { AskInPlace } from "../../kit/ask-in-place";
import { Label, ProgressBar, TextButton } from "../../kit/chrome";

// Ready is said in the main text tone and the rest quieter: the tones the labels already have.
const STATE_TONE: Record<RowState, "bone" | "muted" | "faint"> = { ready: "bone", downloading: "muted", paused: "muted", none: "faint" };

/** The Remove question in place, for a row or for Remove all. */
export function RemoveAsk({ id, what, bytes, stops, onConfirm, onKeep }: { id: string; what: Removed; bytes: number; stops: boolean; onConfirm: () => void; onKeep: () => void }) {
  const labels = removeLabels(what);
  return (
    <AskInPlace
      testID={`pictures-ask-${id}`}
      sentence={removeAsk(what, bytes, stops)}
      confirm={{ label: "Remove", testID: `pictures-confirm-${id}`, accessibilityLabel: labels.confirm, onPress: onConfirm }}
      keep={{ testID: `pictures-keep-${id}`, accessibilityLabel: labels.keep, onPress: onKeep }}
    />
  );
}

export function StorageRow({
  row,
  name,
  note,
  what,
  keep,
  busy,
  everything,
  offered = true,
  why,
  asking,
  onStart,
  onStop,
  onAsk,
  onConfirm,
  onKeep,
}: {
  row: RowCount;
  name: string;
  // A few words after the size that say what the row holds, where its name does not.
  note?: string;
  what: Removed;
  keep: Keep;
  busy: boolean;
  // Download everything is on: the rows show its progress, and the Remove question says it stops.
  everything: boolean;
  // The setting and the Collection let this row download (which.ts, `groupOffered`); false takes its Download away.
  offered?: boolean;
  // Why the row has no Download (words.ts, `noDownloadLine`), said in its size line.
  why?: string | null;
  // The bytes the open Remove question says it frees, or null while the row is not asking.
  asking: number | null;
  onStart: () => void;
  onStop: () => void;
  onAsk: () => void;
  onConfirm: () => void;
  onKeep: () => void;
}) {
  const s = useUiScale();
  const state = rowState(row, { busy, everything, keep });
  const action = mainAction(state, everything, offered);
  const size = sizeLine(row, state, why);
  const sizes = [size, note ?? ""].filter(Boolean).join(" · ");
  // Something of the row is on the device, or its group is kept: Remove takes both away.
  const removable = row.held > 0 || keep !== "none";
  return (
    <View testID={`pictures-row-${row.id}`} className="min-h-touch" style={{ paddingVertical: 6 * s, gap: 4 * s }}>
      <View className="flex-row flex-wrap items-center justify-between" style={{ columnGap: 12 * s }}>
        <Text className="shrink text-body font-semibold text-bone">{name}</Text>
        <Label testID={`pictures-state-${row.id}`} tone={STATE_TONE[state]}>
          {stateLabel(state, rowPercent(row))}
        </Label>
      </View>
      {barShows(row, state) ? <ProgressBar value={row.totalBytes > 0 ? row.heldBytes : row.held} max={row.totalBytes > 0 ? row.totalBytes : row.total} /> : null}
      <View className="flex-row flex-wrap items-center justify-between" style={{ columnGap: 12 * s }}>
        {sizes ? <Label testID={`pictures-size-${row.id}`}>{sizes}</Label> : <View />}
        {/* The buttons' words line up with the row's right edge: a text button pads its own target. */}
        <View className="-mx-3 flex-row">
          {action ? (
            <TextButton
              label={action.label}
              tone="accent"
              testID={`pictures-${action.does}-${row.id}`}
              accessibilityLabel={actionLabel(action.label, what)}
              onPress={action.does === "start" ? onStart : onStop}
            />
          ) : null}
          {removable ? <TextButton label="Remove" tone="muted" testID={`pictures-remove-${row.id}`} accessibilityLabel={removeLabels(what).confirm} onPress={onAsk} /> : null}
        </View>
      </View>
      {asking === null ? null : <RemoveAsk id={row.id} what={what} bytes={asking} stops={everything} onConfirm={onConfirm} onKeep={onKeep} />}
    </View>
  );
}
