// The families in the left pane of an expanded Feats screen (docs/design-system-feats.md, Wide screens): one row for each, its badge (box 48), its name, a thin meter of the share earned in the accent and
// "6 of 11". A row is one button that shows the family in the right pane. The family shown has the selected row's look (`selectedWash` and a 3 pt accentHigh bar at the leading edge, as `ListRow` draws it)
// and is selected to a screen reader; while the right pane shows something else (a search) no row is selected. Not in a FlashList: seven rows in a ScrollView.
import { Pressable, useWindowDimensions, View } from "react-native";

import type { Tier } from "../../campaign/feats/catalogue";
import { rowSurface, selectedWash } from "../../ui/surfaces";
import { Text } from "../../ui/text";
import { useTheme } from "../../ui/theme";
import { capLines, useUiScale } from "../../ui/ui-scale";
import { useTableTokens } from "../../ui/use-table-tokens";
import { useWords } from "../../ui/words";
import { usePalette } from "../kit/palette-hook";
import type { FamilyTile } from "./cabinet";
import { FeatPicture, readsBare } from "./picture";
import { FamilyMeter } from "./tiles";
import { countWords, tierWord, tileLabel } from "./words";

// The count's width ("10 of 18" at Medium), so the meters of every row end together.
const COUNT_WIDTH = 44;

/** One family. `selected` is undefined while no family is shown, so no row says it is selected. */
function FamilyRow({ tile, selected, onPress }: { tile: FamilyTile; selected: boolean | undefined; onPress: () => void }) {
  const w = useWords();
  const s = useUiScale();
  const t = useTableTokens();
  const palette = usePalette();
  const light = useTheme() === "light";
  const { fontScale } = useWindowDimensions();
  const badge = tile.stack[0]?.featId;
  return (
    <Pressable
      testID={`feats-family-row-${tile.tier}`}
      collapsable={false}
      accessibilityRole="button"
      accessibilityState={selected == null ? undefined : { selected }}
      accessibilityLabel={tileLabel(tile.tier, tile.earned, tile.total, w)}
      accessibilityHint={w.a11yShowsFamily}
      onPress={onPress}
    >
      {/* The surface is on a view inside: NativeWind drops a style function on a Pressable that also has a className. */}
      {({ pressed }) => (
        <View className="flex-row items-center overflow-hidden rounded-item" style={{ minHeight: 44 * s, gap: 14 * s, paddingHorizontal: 14 * s, paddingVertical: 10 * s, ...(selected === true ? selectedWash(t) : pressed ? rowSurface(true, t) : null) }}>
          {selected === true ? <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 3 * s, backgroundColor: palette.accentHigh }} /> : null}
          {badge != null ? <FeatPicture id={badge} tier={tile.tier} size={48} bare={light && readsBare(tile.tier, "ground")} /> : null}
          <View className="min-w-0 flex-1" style={{ gap: 6 * s }}>
            <Text numberOfLines={capLines(1, fontScale)} className={`font-display ${selected === true ? "text-accentHigh" : "text-bone"}`} style={{ fontSize: 16 * s, lineHeight: 21 * s }}>
              {tierWord(tile.tier, w)}
            </Text>
            <View className="flex-row items-center" style={{ gap: 10 * s }}>
              <View className="flex-1">
                <FamilyMeter earned={tile.earned} total={tile.total} testID={`feats-family-row-meter-${tile.tier}`} accessible={false} height={4} tone="accent" />
              </View>
              <Text testID={`feats-family-row-count-${tile.tier}`} className="text-right text-label text-muted" style={{ minWidth: COUNT_WIDTH * s }}>
                {countWords(tile.earned, tile.total, w)}
              </Text>
            </View>
          </View>
        </View>
      )}
    </Pressable>
  );
}

/** The families, in the catalogue's order, `selected` marked; null marks none. */
export function FamilyRows({ tiles, selected, onSelect }: { tiles: readonly FamilyTile[]; selected: Tier | null; onSelect: (tier: Tier) => void }) {
  const s = useUiScale();
  return (
    <View testID="feats-family-rows" style={{ gap: 4 * s }}>
      {tiles.map((tile) => (
        <FamilyRow key={tile.tier} tile={tile} selected={selected == null ? undefined : tile.tier === selected} onPress={() => onSelect(tile.tier)} />
      ))}
    </View>
  );
}
