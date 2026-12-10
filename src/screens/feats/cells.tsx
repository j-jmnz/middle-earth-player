// The cell of a family's page and of the search results (docs/design-system-feats.md, A family's page): a badge, the feat's name and under it the date earned or "Not earned". One pressable that opens the feat's
// sheet and a screen reader hears as one sentence; the picture is hidden.
import type { ReactNode } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";

import { Text } from "../../ui/text";
import { capLines, useUiScale } from "../../ui/ui-scale";
import { Label } from "../kit/chrome";
import type { Tier } from "../../campaign/feats/catalogue";
import { COLUMNS, fillersOf, type FamilyCell } from "./cabinet";
import { FeatPicture } from "./picture";
import { badgeLabel, badgeLine, TIER_SECTIONS, TIER_WORDS } from "./words";

/** One feat: its badge (box 72, dimmed when not earned), its name in Marcellus SC 12 / 16 centred, up to two lines at the phone's default text size and the whole name above it, and the date or Not earned. */
function BadgeCell({ cell, onPress }: { cell: FamilyCell; onPress: () => void }) {
  const s = useUiScale();
  const { fontScale } = useWindowDimensions();
  const { feat, earnedAt } = cell;
  const earned = earnedAt != null;
  return (
    <Pressable testID={`feat-cell-${feat.id}`} collapsable={false} accessibilityRole="button" accessibilityLabel={badgeLabel(feat, earnedAt)} accessibilityHint="Opens the feat" onPress={onPress} className="min-w-0 flex-1 items-center" style={{ minHeight: 44 * s, paddingVertical: 4 * s }}>
      <FeatPicture id={feat.id} tier={feat.tier} size={72} locked={!earned} />
      <Text numberOfLines={capLines(2, fontScale)} className={`mt-1 text-center font-display ${earned ? "text-bone" : "text-muted"}`} style={{ fontSize: 12 * s, lineHeight: 16 * s, minHeight: 32 * s }}>
        {feat.name}
      </Text>
      <Text testID={`feat-cell-line-${feat.id}`} className={`text-center text-label ${earned ? "text-muted" : "text-faint"}`}>
        {badgeLine(earnedAt)}
      </Text>
    </Pressable>
  );
}

/** The empty places that keep each item of a short line as wide as in a full one of `size` (`inLines`, cabinet.ts). */
export function Fillers({ line, size }: { line: readonly unknown[]; size: number }) {
  return Array.from({ length: fillersOf(line, size) }, (_, at) => <View key={`gap-${at}`} className="min-w-0 flex-1" />);
}

/** A line of the grid: its cells, and empty places that keep each as wide as in a full line. */
export function CellLine({ cells, onOpen }: { cells: readonly FamilyCell[]; onOpen: (cell: FamilyCell) => void }) {
  const s = useUiScale();
  return (
    <View className="flex-row" style={{ paddingBottom: 8 * s, gap: 8 * s }}>
      {cells.map((cell) => (
        <BadgeCell key={cell.feat.id} cell={cell} onPress={() => onOpen(cell)} />
      ))}
      <Fillers line={cells} size={COLUMNS} />
    </View>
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
  const s = useUiScale();
  return (
    <View testID={`feats-head-${tier}`} accessible accessibilityRole="header" accessibilityLabel={`${TIER_WORDS[tier]}, ${TIER_SECTIONS[tier]}`} className="flex-row flex-wrap items-end" style={{ minHeight: 44 * s, columnGap: 10 * s, paddingTop: 10 * s, paddingBottom: 4 * s }}>
      <HeadText>{TIER_WORDS[tier]}</HeadText>
      <Label>{TIER_SECTIONS[tier]}</Label>
    </View>
  );
}
