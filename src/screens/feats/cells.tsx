// The cell of a family's page and of the search results (docs/design-system-feats.md, A family's page, Earned and not earned): the badge in its seat, the feat's name and under it the date earned, the progress
// or "Not earned". One pressable that opens the feat's sheet and a screen reader hears as one sentence; the picture is hidden. The grid's columns and seat come from its column's width (grid-fit.ts).
import type { ReactNode } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";

import { withSound } from "../../ui/sound/sound";
import { Text } from "../../ui/text";
import { capLines, textSize, useUiScale } from "../../ui/ui-scale";
import { useWords } from "../../ui/words";
import { Label } from "../kit/chrome";
import type { Tier } from "../../campaign/feats/catalogue";
import type { Progress } from "../../campaign/feats/judge";
import { fillersOf, type FamilyCell } from "./cabinet";
import { CELL_GAP, type GridFit } from "./grid-fit";
import { FeatSeat } from "./seat";
import { cellLine, cellSpoken, featName, nameTone, tierSection, tierWord } from "./words";

/** The gap between the name box and the line under it. */
const LINE_GAP = 6;

/**
 * One feat: its seat (`fit.seat`, lit when earned, empty when not), its name in Marcellus SC (12 / 16 on a phone, larger in a wider grid) centred, up to two lines at the phone's default text size and the whole
 * name above it, and the date in the accent, or the progress, muted (nothing for another feat not earned).
 */
function BadgeCell({ cell, progress, fit, onPress }: { cell: FamilyCell; progress: Progress | undefined; fit: GridFit; onPress: () => void }) {
  const w = useWords();
  const s = useUiScale();
  const { fontScale } = useWindowDimensions();
  const { feat, earnedAt } = cell;
  const earned = earnedAt != null;
  const line = cellLine(earnedAt, progress, w);
  const lineHeight = fit.name + 4;
  return (
    <Pressable testID={`feat-cell-${feat.id}`} collapsable={false} accessibilityRole="button" accessibilityLabel={cellSpoken(feat, earnedAt, progress, w)} accessibilityHint={w.a11yOpensFeat} onPress={withSound(onPress, "ui.pick")} className="min-w-0 flex-1 items-center" style={{ minHeight: 44 * s, paddingVertical: 4 * s }}>
      <FeatSeat id={feat.id} tier={feat.tier} seat={fit.seat} earned={earned} />
      <Text numberOfLines={capLines(2, fontScale)} className={`text-center font-display ${nameTone(earned)}`} style={{ marginTop: 8 * s, fontSize: textSize(s, fit.name), lineHeight: lineHeight * s, minHeight: 2 * lineHeight * s }}>
        {featName(feat, w)}
      </Text>
      {/* The name box holds two lines in every cell, so the lines under the names of a row align, and a gap under it keeps a two-line name off its line. */}
      {line ? (
        <Text testID={`feat-cell-line-${feat.id}`} className={`text-center text-label ${line.tone}`} style={{ marginTop: LINE_GAP * s }}>
          {line.text}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** The empty places that keep each item of a short line as wide as in a full one of `size` (`inLines`, cabinet.ts). */
export function Fillers({ line, size }: { line: readonly unknown[]; size: number }) {
  return Array.from({ length: fillersOf(line, size) }, (_, at) => <View key={`gap-${at}`} className="min-w-0 flex-1" />);
}

/** A line of the grid: its cells, and empty places that keep each as wide as in a full line of `fit.columns`. `progress` is how far each feat not earned is. */
export function CellLine({ cells, progress, fit, onOpen }: { cells: readonly FamilyCell[]; progress: ReadonlyMap<string, Progress>; fit: GridFit; onOpen: (cell: FamilyCell) => void }) {
  const s = useUiScale();
  return (
    <View className="flex-row" style={{ paddingBottom: fit.rowGap * s, gap: CELL_GAP * s }}>
      {cells.map((cell) => (
        <BadgeCell key={cell.feat.id} cell={cell} progress={progress.get(cell.feat.id)} fit={fit} onPress={() => onOpen(cell)} />
      ))}
      <Fillers line={cells} size={fit.columns} />
    </View>
  );
}

/** The heading of the right pane of an expanded window: the family's name, or the number of feats a search found. Marcellus SC 28 in bone, a header to a screen reader. */
export function PaneTitle({ testID, children }: { testID: string; children: ReactNode }) {
  const s = useUiScale();
  return (
    <Text testID={testID} accessibilityRole="header" className="font-display text-bone" style={{ fontSize: 28 * s, lineHeight: 34 * s, paddingTop: 8 * s }}>
      {children}
    </Text>
  );
}

/** The word of a section's heading on the Cabinet (Latest, a family in the search results): Marcellus SC 15 in moon. */
export function HeadText({ children }: { children: ReactNode }) {
  const s = useUiScale();
  return (
    <Text className="font-display text-moon" style={{ fontSize: 15 * s, lineHeight: 20 * s, letterSpacing: 1 * s }}>
      {children}
    </Text>
  );
}

/** A family's heading over its search results: the tier word in moon and the subtitle muted. A header to a screen reader. */
export function FamilyHead({ tier }: { tier: Tier }) {
  const w = useWords();
  const s = useUiScale();
  return (
    <View testID={`feats-head-${tier}`} accessible accessibilityRole="header" accessibilityLabel={`${tierWord(tier, w)}, ${tierSection(tier, w)}`} className="flex-row flex-wrap items-end" style={{ minHeight: 44 * s, columnGap: 10 * s, paddingTop: 10 * s, paddingBottom: 4 * s }}>
      <HeadText>{tierWord(tier, w)}</HeadText>
      <Label>{tierSection(tier, w)}</Label>
    </View>
  );
}
