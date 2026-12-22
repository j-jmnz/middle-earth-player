// The first level of the Feats screen (docs/design-system-feats.md, Feats screen): the family tile, the completion meter and the Latest strip. A tile is one button that opens the family's page and a screen reader
// hears as one sentence; its pictures are hidden. The meter is a thin track with one fill colour for every family, so a tier is told by its word and never by colour. Nothing here casts a shadow that a
// FlashList would not keep, blurs or filters.
import { Pressable, useWindowDimensions, View } from "react-native";

import type { Feat, Tier } from "../../campaign/feats/catalogue";
import { ITEM_RADIUS } from "../../ui/radius";
import { withSound } from "../../ui/sound/sound";
import { featSeatSurface, tileSurface } from "../../ui/surfaces";
import { Text } from "../../ui/text";
import { useTheme } from "../../ui/theme";
import { withAlphaHex } from "../../ui/tokens";
import { capLines, textSize, useUiScale } from "../../ui/ui-scale";
import { useTableTokens } from "../../ui/use-table-tokens";
import { useWords } from "../../ui/words";
import { usePalette } from "../kit/palette-hook";
import { inLines, LATEST_SIZE, type FamilyTile } from "./cabinet";
import { Fillers, HeadText } from "./cells";
import { FeatPicture, paleSeat, readsBare } from "./picture";
import { badgeLabel, countWords, meterAccess, tierSection, tierWord, tileLabel, featName } from "./words";

// The track is bone at 20% over the tile, so the bar's whole length shows beside its fill.
const TRACK_ALPHA = 0.2;

/**
 * A family's completion meter: a thin track and a fill of the share earned, the same colour for every family. It is a progress bar to a screen reader; `accessible` false hides it where the words beside it say the
 * same (a tile, a family row). `height` is 6 pt unless given (a family row's is 4); `tone` is moon unless given (a family row's is the accent).
 */
export function FamilyMeter({ earned, total, testID, accessible = true, height, tone }: { earned: number; total: number; testID: string; accessible?: boolean; height?: number; tone?: "moon" | "accent" }) {
  const palette = usePalette();
  const s = useUiScale();
  const share = total <= 0 ? 0 : Math.max(0, Math.min(1, earned / total));
  const tall = (height ?? 6) * s;
  const reading = accessible ? { accessible: true as const, ...meterAccess(earned, total) } : { accessible: false as const, importantForAccessibility: "no-hide-descendants" as const, accessibilityElementsHidden: true, "aria-hidden": true };
  return (
    <View testID={testID} {...reading} className="overflow-hidden rounded-control" style={{ height: tall, backgroundColor: withAlphaHex(palette.bone, TRACK_ALPHA) }}>
      <View className="rounded-control" style={{ height: tall, width: `${Math.round(share * 100)}%`, backgroundColor: tone === "accent" ? palette.accent : palette.moon }} />
    </View>
  );
}

/**
 * Up to three badges in a small stack, each over the one before, every one in full colour whether earned or not. On Light a tier whose pictures do not read on the tile with no seat (`readsBare`) has
 * one seat behind the whole stack, not one under each badge; a lone badge keeps its own.
 */
function BadgeStack({ tile }: { tile: FamilyTile }) {
  const s = useUiScale();
  const t = useTableTokens();
  const light = useTheme() === "light";
  const size = 44;
  const bare = light && readsBare(tile.tier, "tile");
  const grouped = light && !bare && tile.stack.length > 1;
  const seat = grouped ? { borderRadius: ITEM_RADIUS * s, ...featSeatSurface(paleSeat(tile.tier), t) } : null;
  return (
    <View className="self-start" style={{ padding: light ? 4 * s : 0, ...seat }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <View className="flex-row" style={{ height: size * s }}>
        {tile.stack.map((badge, at) => (
          <View key={badge.featId} style={{ marginLeft: at === 0 ? 0 : -(size / 2) * s, zIndex: tile.stack.length - at }}>
            <FeatPicture id={badge.featId} tier={tile.tier} size={size} bare={bare || grouped} />
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * One family: the stack, the name with its count beside it, the subtitle and the meter, which sits at the bottom of the tile so the meters of a line align when one tile is taller. A family that stands alone in its
 * line (the last of an odd count: Mithril) is wide, with its badge at the left. The tile is one stop for a screen reader, so its meter is hidden.
 */
function FamilyTileView({ tile, wide = false, onPress }: { tile: FamilyTile; wide?: boolean; onPress: () => void }) {
  const w = useWords();
  const s = useUiScale();
  const t = useTableTokens();
  const { fontScale } = useWindowDimensions();
  return (
    <Pressable testID={`feats-tile-${tile.tier}`} collapsable={false} accessibilityRole="button" accessibilityLabel={tileLabel(tile.tier, tile.earned, tile.total, w)} accessibilityHint={w.a11yOpensFamily} onPress={onPress} className="min-w-0 flex-1">
      {({ pressed }) => (
        <View className={`flex-1 rounded-container ${wide ? "flex-row items-center" : ""}`} style={{ padding: 10 * s, gap: 6 * s, ...tileSurface(pressed, t) }}>
          <BadgeStack tile={tile} />
          <View className="min-w-0 flex-1 self-stretch" style={{ gap: 2 * s }}>
            <View className="flex-row flex-wrap items-end justify-between" style={{ columnGap: 6 * s }}>
              <Text numberOfLines={capLines(1, fontScale)} className="font-display text-bone" style={{ fontSize: 17 * s, lineHeight: 22 * s }}>
                {tierWord(tile.tier, w)}
              </Text>
              <Text testID={`feats-count-${tile.tier}`} className="text-label text-moon">
                {countWords(tile.earned, tile.total, w)}
              </Text>
            </View>
            <Text numberOfLines={capLines(1, fontScale)} className="text-label text-muted">
              {tierSection(tile.tier, w)}
            </Text>
            <View className="mt-auto" style={{ paddingTop: 4 * s }}>
              <FamilyMeter earned={tile.earned} total={tile.total} testID={`feats-meter-${tile.tier}`} accessible={false} />
            </View>
          </View>
        </View>
      )}
    </Pressable>
  );
}

/** The tiles: two in a line, and the last of an odd count, standing alone, wide. */
export function TileGrid({ tiles, onOpen }: { tiles: readonly FamilyTile[]; onOpen: (tier: Tier) => void }) {
  const s = useUiScale();
  const lines = inLines(tiles, 2);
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

/** Latest: the last feats earned as small badges with their name (the cell's type, two lines), each opening its sheet. Not drawn when none is earned. On Light a badge that reads on the ground has no seat. */
export function LatestStrip({ feats, onOpen }: { feats: readonly { feat: Feat; at: number }[]; onOpen: (feat: Feat) => void }) {
  const w = useWords();
  const s = useUiScale();
  const { fontScale } = useWindowDimensions();
  const light = useTheme() === "light";
  if (feats.length === 0) return null;
  return (
    <View testID="feats-latest" style={{ paddingBottom: 12 * s }}>
      <View accessibilityRole="header">
        <HeadText>{w.ftLatest}</HeadText>
      </View>
      <View className="flex-row" style={{ paddingTop: 4 * s }}>
        {feats.map(({ feat, at }) => (
          <Pressable key={feat.id} testID={`feats-latest-${feat.id}`} collapsable={false} accessibilityRole="button" accessibilityLabel={badgeLabel(feat, at, w)} accessibilityHint={w.a11yOpensFeat} onPress={withSound(() => onOpen(feat), "ui.pick")} className="min-w-0 flex-1 items-center" style={{ minHeight: 44 * s, paddingVertical: 2 * s }}>
            <FeatPicture id={feat.id} tier={feat.tier} size={52} bare={light && readsBare(feat.tier, "ground")} />
            <Text numberOfLines={capLines(2, fontScale)} className="mt-1 text-center font-display text-bone" style={{ fontSize: textSize(s, 12), lineHeight: 16 * s, minHeight: 32 * s }}>
              {featName(feat, w)}
            </Text>
          </Pressable>
        ))}
        <Fillers line={feats} size={LATEST_SIZE} />
      </View>
    </View>
  );
}
