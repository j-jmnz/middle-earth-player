// The first level of the Feats screen (docs/design-system-feats.md, Feats screen): the family tile, the completion meter and the Latest strip. A tile is one button that opens the family's page and a screen reader
// hears as one sentence; its pictures are hidden. The meter is a thin track with one fill colour for every family, so a tier is told by its word and never by colour. Nothing here casts a shadow that a
// FlashList would not keep, blurs or filters.
import { Pressable, useWindowDimensions, View } from "react-native";

import type { Feat, Tier } from "../../campaign/feats/catalogue";
import { tileSurface } from "../../ui/surfaces";
import { Text } from "../../ui/text";
import { withAlphaHex } from "../../ui/tokens";
import { capLines, useUiScale } from "../../ui/ui-scale";
import { useTableTokens } from "../../ui/use-table-tokens";
import { usePalette } from "../kit/palette-hook";
import type { FamilyTile } from "./cabinet";
import { FeatPicture } from "./picture";
import { badgeLabel, badgeLine, countWords, LATEST_HEAD, meterAccess, tileLabel, TIER_SECTIONS, TIER_WORDS } from "./words";

/** A family's completion meter: a thin track and a fill of the share earned, the same colour for every family. */
export function FamilyMeter({ earned, total, testID }: { earned: number; total: number; testID: string }) {
  const palette = usePalette();
  const s = useUiScale();
  const share = total <= 0 ? 0 : Math.max(0, Math.min(1, earned / total));
  return (
    <View testID={testID} accessible {...meterAccess(earned, total)} className="overflow-hidden rounded-control" style={{ height: 6 * s, backgroundColor: withAlphaHex(palette.bone, 0.12) }}>
      <View className="rounded-control" style={{ height: 6 * s, width: `${Math.round(share * 100)}%`, backgroundColor: palette.moon }} />
    </View>
  );
}

/** Up to three badges in a small stack, each over the one before: earned ones in full colour, the rest dimmed as the picture does. */
function BadgeStack({ tile }: { tile: FamilyTile }) {
  const s = useUiScale();
  const size = 44;
  return (
    <View className="flex-row" style={{ height: size * s }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {tile.stack.map((badge, at) => (
        <View key={badge.featId} style={{ marginLeft: at === 0 ? 0 : -(size / 2) * s, zIndex: tile.stack.length - at }}>
          <FeatPicture id={badge.featId} tier={tile.tier} size={size} locked={!badge.earned} />
        </View>
      ))}
    </View>
  );
}

/** One family: the stack, the name with its count beside it, the subtitle and the meter. Mithril is one wide tile with its badge at the left. */
export function FamilyTileView({ tile, wide = false, onPress }: { tile: FamilyTile; wide?: boolean; onPress: () => void }) {
  const s = useUiScale();
  const t = useTableTokens();
  const { fontScale } = useWindowDimensions();
  return (
    <Pressable testID={`feats-tile-${tile.tier}`} collapsable={false} accessibilityRole="button" accessibilityLabel={tileLabel(tile.tier, tile.earned, tile.total)} accessibilityHint="Opens the family" onPress={onPress} className="min-w-0 flex-1">
      {({ pressed }) => (
        <View className={`rounded-container ${wide ? "flex-row items-center" : ""}`} style={{ padding: 10 * s, gap: 6 * s, ...tileSurface(pressed, t) }}>
          <BadgeStack tile={tile} />
          <View className="min-w-0 flex-1" style={{ gap: 2 * s }}>
            <View className="flex-row flex-wrap items-end justify-between" style={{ columnGap: 6 * s }}>
              <Text numberOfLines={capLines(1, fontScale)} className="font-display text-bone" style={{ fontSize: 17 * s, lineHeight: 22 * s }}>
                {TIER_WORDS[tile.tier]}
              </Text>
              <Text testID={`feats-count-${tile.tier}`} className="text-label text-moon">
                {countWords(tile.earned, tile.total)}
              </Text>
            </View>
            <Text numberOfLines={capLines(1, fontScale)} className="text-label text-muted">
              {TIER_SECTIONS[tile.tier]}
            </Text>
            <View style={{ paddingTop: 4 * s }}>
              <FamilyMeter earned={tile.earned} total={tile.total} testID={`feats-meter-${tile.tier}`} />
            </View>
          </View>
        </View>
      )}
    </Pressable>
  );
}

/** The tiles: two in a line, and the last, when it stands alone (Mithril), wide. */
export function TileGrid({ tiles, onOpen }: { tiles: readonly FamilyTile[]; onOpen: (tier: Tier) => void }) {
  const s = useUiScale();
  const lines: (readonly FamilyTile[])[] = [];
  for (let at = 0; at < tiles.length; at += 2) lines.push(tiles.slice(at, at + 2));
  return (
    <View style={{ gap: 10 * s }}>
      {lines.map((line) => (
        <View key={line[0]?.tier} className="flex-row" style={{ gap: 10 * s }}>
          {line.map((tile) => (
            <FamilyTileView key={tile.tier} tile={tile} wide={line.length === 1} onPress={() => onOpen(tile.tier)} />
          ))}
        </View>
      ))}
    </View>
  );
}

/** Latest: the last feats earned as small badges with their date, each opening its sheet. Not drawn when none is earned. */
export function LatestStrip({ feats, onOpen }: { feats: readonly { feat: Feat; at: number }[]; onOpen: (feat: Feat) => void }) {
  const s = useUiScale();
  if (feats.length === 0) return null;
  return (
    <View testID="feats-latest" style={{ paddingBottom: 12 * s }}>
      <Text accessibilityRole="header" className="font-display text-moon" style={{ fontSize: 15 * s, lineHeight: 20 * s, letterSpacing: 1 * s }}>
        {LATEST_HEAD}
      </Text>
      <View className="flex-row" style={{ paddingTop: 4 * s }}>
        {feats.map(({ feat, at }) => (
          <Pressable key={feat.id} testID={`feats-latest-${feat.id}`} collapsable={false} accessibilityRole="button" accessibilityLabel={badgeLabel(feat, at)} accessibilityHint="Opens the feat" onPress={() => onOpen(feat)} className="min-w-0 flex-1 items-center" style={{ minHeight: 44 * s, paddingVertical: 2 * s }}>
            <FeatPicture id={feat.id} tier={feat.tier} size={52} />
            <Text className="text-center text-label text-muted" style={{ fontSize: 11 * s, lineHeight: 15 * s }}>
              {badgeLine(at)}
            </Text>
          </Pressable>
        ))}
        {Array.from({ length: Math.max(0, 4 - feats.length) }, (_, at) => (
          <View key={`gap-${at}`} className="min-w-0 flex-1" />
        ))}
      </View>
    </View>
  );
}
