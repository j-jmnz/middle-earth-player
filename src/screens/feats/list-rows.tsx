// The list view of a family's page (docs/design-system-feats.md, A family's page): each feat is one full-width row with its badge, its name, the date earned or "Not earned", its whole condition and, for a counted
// feat not earned with some progress, the bar and words of its progress. One pressable that opens the feat's sheet and a screen reader hears as one sentence; the picture is hidden.
import { Pressable, View } from "react-native";

import type { Progress } from "../../campaign/feats/judge";
import { withSound } from "../../ui/sound/sound";
import { rowSurface } from "../../ui/surfaces";
import { Text } from "../../ui/text";
import { useUiScale } from "../../ui/ui-scale";
import { useTableTokens } from "../../ui/use-table-tokens";
import { useWords } from "../../ui/words";
import { ProgressBar } from "../kit/chrome";
import { usePalette } from "../kit/palette-hook";
import type { FamilyCell } from "./cabinet";
import { FeatPicture } from "./picture";
import { badgeLine, featName, featText, isCounted, nameTone, progressWords, rowLabel } from "./words";

/** One feat as a row: the badge (box 52, dimmed when not earned), then the name with the date centred on its line, the condition in full and the progress. A hairline closes the row; a press fills it with the rows' pressed fill. */
export function FeatRow({ cell, progress, onPress }: { cell: FamilyCell; progress: Progress | undefined; onPress: () => void }) {
  const w = useWords();
  const s = useUiScale();
  const t = useTableTokens();
  const palette = usePalette();
  const { feat, earnedAt } = cell;
  const earned = earnedAt != null;
  const counted = !earned && isCounted(progress);
  return (
    <Pressable
      testID={`feat-row-${feat.id}`}
      collapsable={false}
      accessibilityRole="button"
      accessibilityLabel={rowLabel(feat, earnedAt, progress, w)}
      accessibilityHint={w.a11yOpensFeat}
      onPress={withSound(onPress, "ui.pick")}
      style={{ minHeight: 44 * s, borderBottomWidth: 1, borderBottomColor: palette.hairline }}
    >
      {({ pressed }) => (
        <View className="flex-row items-start" style={{ gap: 12 * s, paddingVertical: 10 * s, ...(pressed ? rowSurface(true, t) : null) }}>
          <FeatPicture id={feat.id} tier={feat.tier} size={52} locked={!earned} />
          <View className="min-w-0 flex-1" style={{ gap: 4 * s }}>
            <View className="flex-row flex-wrap items-center justify-between" style={{ columnGap: 8 * s }}>
              <Text className={`min-w-0 shrink font-display text-heading ${nameTone(earned)}`}>{featName(feat, w)}</Text>
              <Text testID={`feat-row-line-${feat.id}`} className="text-label text-muted">
                {badgeLine(earnedAt, w)}
              </Text>
            </View>
            <Text testID={`feat-row-condition-${feat.id}`} className="text-body text-muted">
              {featText(feat, w)}
            </Text>
            {counted ? (
              <View testID={`feat-row-progress-${feat.id}`} style={{ gap: 4 * s, paddingTop: 2 * s }}>
                {progress.have > 0 ? <ProgressBar value={progress.have} max={progress.need} /> : null}
                <Text className="text-label text-muted">{progressWords(feat, progress, w)}</Text>
              </View>
            ) : null}
          </View>
        </View>
      )}
    </Pressable>
  );
}
