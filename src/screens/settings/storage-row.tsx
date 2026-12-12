// One row of the web app's Storage page (docs/design-system.md, Pictures on this device): a campaign, the deck cards, the music or the rules booklets. Its name with its state as a label, a bar
// while it is started and not complete, its size, one main button named for the state (Download, Pause, Resume; the kit's secondary button, so it reads as the row's action) and a quiet
// Remove (a muted text button), which asks in place and says the space it frees.
import { View } from "react-native";

import { Text } from "../../ui/text";
import { useUiScale } from "../../ui/ui-scale";
import type { Keep } from "../images/storage/plan";
import { barShows, mainAction, rowPercent, rowState, sizeLine, stateLabel, type RowCount, type RowState } from "../images/storage/rows";
import { actionLabel, actionWords, removeAsk, removeLabels, type Freed, type Removed } from "../images/storage/words";
import { useWords } from "../../ui/words";
import { AskInPlace } from "../kit/ask-in-place";
import { Label, ProgressBar, SecondaryButton, TextButton } from "../kit/chrome";

// Ready is said in the main text tone and the rest in muted, which holds its contrast on both themes where faint does not at this size.
const STATE_TONE: Record<RowState, "bone" | "muted"> = { ready: "bone", downloading: "muted", paused: "muted", partly: "muted", none: "muted" };

/** The Remove question in place, for a row or for Remove all. */
export function RemoveAsk({ id, what, freed, stops, also, onConfirm, onKeep }: { id: string; what: Removed; freed: Freed; stops: boolean; also?: string; onConfirm: () => void; onKeep: () => void }) {
  const w = useWords();
  const labels = removeLabels(what);
  return (
    <AskInPlace
      testID={`pictures-ask-${id}`}
      sentence={also ? `${removeAsk(what, freed, stops, w)} ${also}` : removeAsk(what, freed, stops, w)}
      confirm={{ label: w.actionRemove, testID: `pictures-confirm-${id}`, accessibilityLabel: labels.confirm, onPress: onConfirm }}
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
  reason,
  covers,
  onOpenCollection,
  asking,
  also,
  onStart,
  onResume,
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
  // The same reason on a line of its own under the size, where the page keeps the size and Remove on one line.
  reason?: string | null;
  // The sets or campaigns the row covers, said under its name where the name is the publisher's.
  covers?: string;
  // The row has no Download for want of a set that is on: its button opens the Collection on the Fan-made side.
  onOpenCollection?: () => void;
  // What the open Remove question says it frees, or null while the row is not asking.
  asking: Freed | null;
  // A sentence the Remove question ends with, for a row whose Remove does more than free space.
  also?: string;
  // Download takes the whole group; Resume goes on with the group as it is kept.
  onStart: () => void;
  onResume: () => void;
  onStop: () => void;
  onAsk: () => void;
  onConfirm: () => void;
  onKeep: () => void;
}) {
  const s = useUiScale();
  const w = useWords();
  const state = rowState(row, { busy, everything, keep });
  const action = mainAction(state, everything, offered);
  const size = sizeLine(row, state, why, w);
  const sizes = [size, note ?? ""].filter(Boolean).join(" · ");
  // Something of the row is on the device, or its group is kept: Remove takes both away.
  const removable = row.held > 0 || keep !== "none";
  const press = action?.does === "stop" ? onStop : action?.does === "resume" ? onResume : onStart;
  return (
    <View testID={`pictures-row-${row.id}`} className="min-h-touch" style={{ paddingVertical: 6 * s, gap: 4 * s }}>
      <View className="flex-row flex-wrap items-center justify-between" style={{ columnGap: 12 * s }}>
        <Text className="shrink text-body font-semibold text-bone">{name}</Text>
        <Label testID={`pictures-state-${row.id}`} tone={STATE_TONE[state]}>
          {stateLabel(state, rowPercent(row), w)}
        </Label>
      </View>
      {covers ? <Label testID={`pictures-covers-${row.id}`}>{covers}</Label> : null}
      {barShows(row, state) ? <ProgressBar value={row.totalBytes > 0 ? row.heldBytes : row.held} max={row.totalBytes > 0 ? row.totalBytes : row.total} /> : null}
      <View className="flex-row flex-wrap items-center justify-between" style={{ columnGap: 12 * s }}>
        {sizes ? <Label testID={`pictures-size-${row.id}`}>{sizes}</Label> : <View />}
        <View className="flex-row items-center">
          {/* Download and Resume share the id `start`: both start the row's download. */}
          {action ? <SecondaryButton label={actionWords(w)[action.label]} testID={`pictures-${action.does === "stop" ? "stop" : "start"}-${row.id}`} accessibilityLabel={actionLabel(action.label, what)} onPress={press} /> : null}
          {/* Remove's word lines up with the row's right edge: a text button pads its own target. */}
          {removable ? (
            <View className="-mr-3">
              <TextButton label={w.actionRemove} tone="muted" testID={`pictures-remove-${row.id}`} accessibilityLabel={removeLabels(what).confirm} onPress={onAsk} />
            </View>
          ) : null}
        </View>
      </View>
      {reason ? <Label testID={`pictures-reason-${row.id}`}>{reason}</Label> : null}
      {onOpenCollection ? (
        <View className="-ml-3 flex-row">
          <TextButton label={w.actionOpenCollection} tone="accent" testID={`pictures-open-collection-${row.id}`} accessibilityLabel="Open the Collection to turn on a fan-made set" onPress={onOpenCollection} />
        </View>
      ) : null}
      {asking === null ? null : <RemoveAsk id={row.id} what={what} freed={asking} stops={everything} also={also} onConfirm={onConfirm} onKeep={onKeep} />}
    </View>
  );
}
