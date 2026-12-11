// The families in the left pane of an expanded Feats screen (docs/design-system-feats.md, Wide screens): one row for each, its badge (box 48), its name, a thin bar of the share earned in the accent and "6 of
// 11". A row is one button that shows the family in the right pane; the one shown is raised with a hairline edge and is selected to a screen reader. Not in a FlashList: seven rows in a ScrollView.
import { Pressable, useWindowDimensions, View } from "react-native";

import type { Tier } from "../../campaign/feats/catalogue";
import { Text } from "../../ui/text";
import { useTheme } from "../../ui/theme";
import { withAlphaHex } from "../../ui/tokens";
import { capLines, useUiScale } from "../../ui/ui-scale";
import { usePalette } from "../kit/palette-hook";
import type { FamilyTile } from "./cabinet";
import { FeatPicture, readsBare } from "./picture";
import { countWords, tileLabel, TIER_WORDS } from "./words";

// The bar's track, bone at 20% as the meter's.
const TRACK_ALPHA = 0.2;
// The count's width ("10 of 18" at Medium), so the bars of every row end together.
const COUNT_WIDTH = 44;

function FamilyRow({ tile, selected, onPress }: { tile: FamilyTile; selected: boolean; onPress: () => void }) {
  const s = useUiScale();
  const palette = usePalette();
  const light = useTheme() === "light";
  const { fontScale } = useWindowDimensions();
  const badge = tile.stack[0]?.featId;
  const share = tile.total <= 0 ? 0 : Math.max(0, Math.min(1, tile.earned / tile.total));
  const raised = selected ? { backgroundColor: palette.raised, borderColor: palette.hairline } : { borderColor: "transparent" };
  return (
    <Pressable
      testID={`feats-family-row-${tile.tier}`}
      collapsable={false}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={tileLabel(tile.tier, tile.earned, tile.total)}
      accessibilityHint="Shows the family"
      onPress={onPress}
    >
      {({ pressed }) => (
        <View className="flex-row items-center rounded-container" style={{ minHeight: 44 * s, gap: 14 * s, paddingHorizontal: 14 * s, paddingVertical: 10 * s, borderWidth: 1, ...raised, ...(pressed && !selected ? { backgroundColor: palette.pressed } : null) }}>
          {badge != null ? <FeatPicture id={badge} tier={tile.tier} size={48} bare={light && readsBare(tile.tier, "ground")} /> : null}
          <View className="min-w-0 flex-1" style={{ gap: 6 * s }}>
            <Text numberOfLines={capLines(1, fontScale)} className="font-display text-bone" style={{ fontSize: 16 * s, lineHeight: 21 * s }}>
              {TIER_WORDS[tile.tier]}
            </Text>
            <View className="flex-row items-center" style={{ gap: 10 * s }}>
              <View className="flex-1 overflow-hidden rounded-control" style={{ height: 4 * s, backgroundColor: withAlphaHex(palette.bone, TRACK_ALPHA) }}>
                <View className="rounded-control" style={{ height: 4 * s, width: `${Math.round(share * 100)}%`, backgroundColor: palette.accent }} />
              </View>
              <Text testID={`feats-family-row-count-${tile.tier}`} className="text-right text-label text-muted" style={{ minWidth: COUNT_WIDTH * s }}>
                {countWords(tile.earned, tile.total)}
              </Text>
            </View>
          </View>
        </View>
      )}
    </Pressable>
  );
}

/** The families, in the catalogue's order, `selected` raised. */
export function FamilyRows({ tiles, selected, onSelect }: { tiles: readonly FamilyTile[]; selected: Tier | null; onSelect: (tier: Tier) => void }) {
  const s = useUiScale();
  return (
    <View testID="feats-family-rows" style={{ gap: 4 * s }}>
      {tiles.map((tile) => (
        <FamilyRow key={tile.tier} tile={tile} selected={tile.tier === selected} onPress={() => onSelect(tile.tier)} />
      ))}
    </View>
  );
}
