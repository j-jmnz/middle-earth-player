// The pieces of the Feats list and of the end-of-game group (docs/design-system-feats.md, Feats screen, The end of a game): a shelf cell, a row, Latest, a section head and the closed Nightmare row.
// Nothing here casts a shadow, blurs or filters (the rows live in a FlashList: docs/design-system.md, Performance). Each is one pressable that a screen reader hears as one sentence; the picture is hidden.
import { useEffect, useRef, type ComponentRef, type RefObject } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";

import type { Feat, Tier } from "../../campaign/feats/catalogue";
import type { Progress } from "../../campaign/feats/judge";
import { rowSurface, textSurface } from "../../ui/surfaces";
import { Text } from "../../ui/text";
import { useReaderMode } from "../../ui/screen-reader";
import { capLines, useUiScale } from "../../ui/ui-scale";
import { focusNode, SETTLE_MS } from "../../ui/use-reader-focus";
import { useSizeClass } from "../../ui/use-size-class";
import { useTableTokens } from "../../ui/use-table-tokens";
import { Chevron, Eyebrow, Label, ProgressBar } from "../kit/chrome";
import { usePalette } from "../kit/palette-hook";
import { FeatPicture } from "./picture";
import { aheadLine, cellLabel, closedLabel, earnedWords, isCounted, latestLabel, latestLine, NIGHTMARE_CLOSED, rowLabel, sectionLabel, TIER_SECTIONS, TIER_WORDS } from "./words";

/** The width a shelf cell asks for at Medium: the columns are the room over this times the UI scale and the phone's text size, at least two. */
export const CELL_WIDTH = 84;

// Moves a screen reader's focus to the row after Show more added it (reader mode only; the wait lets the list lay out). A row that is not the first new one does nothing.
function useRowFocus(ref: RefObject<ComponentRef<typeof View> | null>, on: boolean, key: string): void {
  const reader = useReaderMode();
  useEffect(() => {
    if (!on || !reader) return undefined;
    const timer = setTimeout(() => focusNode(ref.current), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [on, reader, key, ref]);
}

/** One feat on the shelf: its picture (seat 72) and its name under it, centred in Marcellus SC 12/16, up to three lines at the phone's default text size and the whole name above it (capLines). No wash, ring or word beside the name: it is earned because it is on the shelf. */
export function FeatCell({ feat, onPress }: { feat: Feat; onPress: () => void }) {
  const s = useUiScale();
  const { fontScale } = useWindowDimensions();
  return (
    <Pressable testID={`feat-cell-${feat.id}`} collapsable={false} accessibilityRole="button" accessibilityLabel={cellLabel(feat)} accessibilityHint="Opens the feat" onPress={onPress} className="min-w-0 flex-1 items-center" style={{ paddingVertical: 6 * s }}>
      <FeatPicture id={feat.id} tier={feat.tier} size={72} />
      <Text numberOfLines={capLines(3, fontScale)} className="mt-1.5 text-center font-display text-bone" style={{ fontSize: 12 * s, lineHeight: 16 * s }}>
        {feat.name}
      </Text>
    </Pressable>
  );
}

/** One line of the shelf: the cells, and empty cells to keep each the same width as in a full line. */
export function ShelfLine({ feats, columns, onOpen }: { feats: readonly Feat[]; columns: number; onOpen: (feat: Feat) => void }) {
  const fillers = Math.max(0, columns - feats.length);
  return (
    <View className="flex-row" testID={`feat-shelf-${feats[0]?.id ?? "none"}`}>
      {feats.map((feat) => (
        <FeatCell key={feat.id} feat={feat} onPress={() => onOpen(feat)} />
      ))}
      {Array.from({ length: fillers }, (_, at) => (
        <View key={`gap-${at}`} className="min-w-0 flex-1" />
      ))}
    </View>
  );
}

/**
 * A feat as a row: the picture on its seat at the top left, the name in heading type, the full condition in body type (never cut) and, for a feat ahead, the label line "Not earned" with its count and a
 * thin bar when it counts. An `earned` row (the Feats earned group) is the colour picture at 64 with no Not earned line. It grows with its text; the picture stays at the top.
 */
export function FeatRow({ feat, progress, earned = false, focus = false, onPress }: { feat: Feat; progress?: Progress | undefined; earned?: boolean; focus?: boolean; onPress: () => void }) {
  const s = useUiScale();
  const t = useTableTokens();
  const palette = usePalette();
  // A screen reader's focus moves to this row when it is the first one Show more has just added.
  const ref = useRef<ComponentRef<typeof View>>(null);
  useRowFocus(ref, focus, feat.id);
  return (
    <Pressable
      ref={ref}
      testID={earned ? `feat-earned-${feat.id}` : `feat-row-${feat.id}`}
      collapsable={false}
      accessibilityRole="button"
      accessibilityLabel={earned ? cellLabel(feat) : rowLabel(feat, progress)}
      accessibilityHint="Opens the feat"
      onPress={onPress}
    >
      {({ pressed }) => (
        <View className="flex-row items-start rounded-item" style={{ minHeight: 80 * s, padding: 12 * s, gap: 12 * s, ...rowSurface(pressed, t) }}>
          <FeatPicture id={feat.id} tier={feat.tier} size={earned ? 64 : 56} locked={!earned} />
          <View className="min-w-0 flex-1">
            <Text className="font-display text-heading text-bone">{feat.name}</Text>
            <Text className="text-body text-muted">{feat.description}</Text>
            {earned ? null : (
              <>
                <Text className="mt-1 text-label text-faint">{aheadLine(feat, progress)}</Text>
                {isCounted(progress) ? (
                  <View className="mt-1.5">
                    <ProgressBar value={progress.have} max={progress.need} />
                  </View>
                ) : null}
              </>
            )}
          </View>
          <View className="self-center" style={{ width: 24 * s, alignItems: "center" }}>
            <Chevron direction="right" color={palette.faint} size={8} />
          </View>
        </View>
      )}
    </Pressable>
  );
}

/** Latest: the last feat earned, first in the list when no filter is set. The picture stacks over the text under 320 pt of width, at a UI scale of 130% or more, or past 130% phone text. */
export function LatestRow({ feat, at, scenario, onPress }: { feat: Feat; at: number; scenario: string | null; onPress: () => void }) {
  const s = useUiScale();
  const { width } = useSizeClass();
  const t = useTableTokens();
  const palette = usePalette();
  const { fontScale } = useWindowDimensions();
  const stacked = width < 320 || s >= 1.3 || fontScale > 1.3;
  return (
    <Pressable testID="feats-latest" collapsable={false} accessibilityRole="button" accessibilityLabel={latestLabel(feat, at, scenario)} accessibilityHint="Opens the feat" onPress={onPress}>
      {({ pressed }) => (
        <View className={`rounded-item ${stacked ? "" : "flex-row items-start"}`} style={{ padding: 12 * s, gap: 12 * s, ...rowSurface(pressed, t) }}>
          <FeatPicture id={feat.id} tier={feat.tier} size={88} />
          <View className="min-w-0 flex-1">
            <Eyebrow tone="moon">Latest</Eyebrow>
            <Text className="font-display text-heading text-bone">{feat.name}</Text>
            <Text className="text-body text-muted">{feat.description}</Text>
            <Text className="mt-1 text-label text-faint">{latestLine(at, scenario)}</Text>
          </View>
          {stacked ? null : (
            <View className="self-center" style={{ width: 24 * s, alignItems: "center" }}>
              <Chevron direction="right" color={palette.faint} size={8} />
            </View>
          )}
        </View>
      )}
    </Pressable>
  );
}

/** A section's head: the tier word in moon, the screen name muted, "9 earned" at the end (on its own line when the three do not fit one). A header to a screen reader. */
export function SectionHead({ tier, earned }: { tier: Tier; earned: number }) {
  const s = useUiScale();
  return (
    <View testID={`feats-head-${tier}`} accessible accessibilityRole="header" accessibilityLabel={sectionLabel(tier, earned)} className="flex-row flex-wrap items-end" style={{ minHeight: 44 * s, columnGap: 10 * s, paddingTop: 10 * s, paddingBottom: 4 * s }}>
      <Text className="font-display text-moon" style={{ fontSize: 15 * s, lineHeight: 20 * s, letterSpacing: 1 * s }}>
        {TIER_WORDS[tier]}
      </Text>
      <Label>{TIER_SECTIONS[tier]}</Label>
      <View className="ml-auto">
        <Label tone="faint">{earnedWords(earned)}</Label>
      </View>
    </View>
  );
}

/** The Nightmare section for a player with no Nightmare win: one folded row. A press opens it as an ordinary section until the player leaves the screen. */
export function ClosedNightmare({ onOpen }: { onOpen: () => void }) {
  const s = useUiScale();
  const t = useTableTokens();
  const palette = usePalette();
  return (
    <Pressable testID="feats-closed-nightmare" collapsable={false} accessibilityRole="button" accessibilityLabel={closedLabel()} accessibilityState={{ expanded: false }} onPress={onOpen}>
      {({ pressed }) => (
        <View className="rounded-item" style={{ minHeight: 44 * s, paddingHorizontal: 4 * s, paddingVertical: 8 * s, ...textSurface(pressed, t) }}>
          <View className="flex-row flex-wrap items-center" style={{ columnGap: 10 * s }}>
            <Chevron direction="right" color={palette.moon} size={9} />
            <Text className="font-display text-moon" style={{ fontSize: 15 * s, lineHeight: 20 * s, letterSpacing: 1 * s }}>
              {TIER_WORDS.nightmare}
            </Text>
            <Label>{TIER_SECTIONS.nightmare}</Label>
          </View>
          <Text className="text-label text-faint" style={{ paddingLeft: 24 * s }}>
            {NIGHTMARE_CLOSED}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
