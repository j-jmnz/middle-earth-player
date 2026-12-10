// The list view of a family's page (docs/design-system-feats.md, A family's page): each feat is one full-width row with its badge, its name, the date earned or "Not earned", its whole condition and, for a counted
// feat not earned, the bar and words of its progress. One pressable that opens the feat's sheet and a screen reader hears as one sentence; the picture is hidden.
import { Pressable, View } from "react-native";

import type { Progress } from "../../campaign/feats/judge";
import { Text } from "../../ui/text";
import { useUiScale } from "../../ui/ui-scale";
import { ProgressBar } from "../kit/chrome";
import { usePalette } from "../kit/palette-hook";
import type { FamilyCell } from "./cabinet";
import { FeatPicture } from "./picture";
import { badgeLine, isCounted, progressWords, rowLabel } from "./words";

/** One feat as a row: the badge (box 52, dimmed when not earned), then the name with the date at its end, the condition in full and the progress. A hairline closes the row. */
export function FeatRow({ cell, progress, onPress }: { cell: FamilyCell; progress: Progress | undefined; onPress: () => void }) {
  const s = useUiScale();
  const palette = usePalette();
  const { feat, earnedAt } = cell;
  const earned = earnedAt != null;
  const counted = !earned && isCounted(progress);
  return (
    <Pressable
      testID={`feat-row-${feat.id}`}
      collapsable={false}
      accessibilityRole="button"
      accessibilityLabel={rowLabel(feat, earnedAt)}
      accessibilityHint="Opens the feat"
      onPress={onPress}
      className="flex-row items-start"
      style={{ minHeight: 44 * s, gap: 12 * s, paddingVertical: 10 * s, borderBottomWidth: 1, borderBottomColor: palette.hairline }}
    >
      <FeatPicture id={feat.id} tier={feat.tier} size={52} locked={!earned} />
      <View className="min-w-0 flex-1" style={{ gap: 4 * s }}>
        <View className="flex-row flex-wrap items-baseline justify-between" style={{ columnGap: 8 * s }}>
          <Text className={`min-w-0 shrink font-display text-heading ${earned ? "text-bone" : "text-muted"}`}>{feat.name}</Text>
          <Text testID={`feat-row-line-${feat.id}`} className={`text-label ${earned ? "text-muted" : "text-faint"}`}>
            {badgeLine(earnedAt)}
          </Text>
        </View>
        <Text testID={`feat-row-condition-${feat.id}`} className="text-body text-muted">
          {feat.description}
        </Text>
        {counted ? (
          <View testID={`feat-row-progress-${feat.id}`} style={{ gap: 4 * s, paddingTop: 2 * s }}>
            <ProgressBar value={progress.have} max={progress.need} />
            <Text className="text-label text-muted">{progressWords(feat, progress)}</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}
