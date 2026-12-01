// A choice tile of the Resolution (docs/design-system.md, Resolution and standalone outcome): a radio with the card's picture, its
// name and its tag. A tile with a card also opens it in the card preview (issue #358): the round View card button on the tile's top
// corner, or a long press on the tile. The button stands beside the radio, not in it, so a tap on the rest of the tile still picks it.
import { Pressable, View } from "react-native";

import type { ResolutionTile } from "../../campaign/resolution-view";
import { longPressA11y } from "../../ui/long-press-action";
import { selectedRingOf, tileSurface } from "../../ui/surfaces";
import { Text } from "../../ui/text";
import { useTableTokens } from "../../ui/use-table-tokens";
import { useUiScale } from "../../ui/ui-scale";
import { CardThumb } from "../images/picture";
import { IconButton } from "../kit/chrome";
import { Magnifier } from "../kit/chrome-marks";

export function ResolutionChoiceTile({ tile, selected, imagesrc, onPress, onPreview }: { tile: ResolutionTile; selected: boolean; imagesrc: string | null; onPress: () => void; onPreview: (() => void) | null }) {
  const t = useTableTokens();
  const s = useUiScale();
  const label = tile.label;
  // A tile with no card (the campaign log line) is a row of its own across the group, in body type: a sentence does not fit a card's cell.
  const wide = tile.wide === true;
  return (
    // Two tiles a row: a boon offered on each hero makes a longer list than one row holds. An odd last tile keeps the two-column width.
    <View style={wide ? { width: "100%" } : { flexBasis: "46%", flexGrow: 1, maxWidth: "50%" }}>
      <Pressable
        testID={`resolution-choice-${tile.optionId}`}
        collapsable={false}
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        aria-checked={selected}
        accessibilityLabel={`${label}${tile.tag ? `, ${tile.tag}` : ""}`}
        onPress={onPress}
        {...(onPreview ? { onLongPress: onPreview, delayLongPress: 350, ...longPressA11y("Show card", onPreview) } : {})}
      >
        {({ pressed }) => (
          <View
            className={wide ? "min-h-14 justify-center rounded-item px-4 py-3" : "min-h-14 items-center rounded-item p-3"}
            style={{ ...tileSurface(pressed, t), ...(selected ? { boxShadow: selectedRingOf(t) } : {}) }}
          >
            {tile.code ? <CardThumb code={tile.code} imagesrc={imagesrc} width={72 * s} height={100 * s} /> : null}
            {wide ? (
              <Text className={`text-body ${selected ? "font-semibold text-accentHigh" : "text-bone"}`}>{label}</Text>
            ) : (
              <Text className={`mt-2.5 text-center font-display text-heading ${selected ? "text-accentHigh" : "text-bone"}`}>{label}</Text>
            )}
            {tile.tag ? <Text className="mt-0.5 text-center text-label text-muted">{tile.tag}</Text> : null}
            {selected ? <Text className={wide ? "mt-0.5 text-label font-semibold text-accentHigh" : "mt-0.5 text-center text-label font-semibold text-accentHigh"}>Selected</Text> : null}
          </View>
        )}
      </Pressable>
      {onPreview ? (
        <View className="absolute" style={{ top: 4 * s, right: 4 * s }}>
          <IconButton label={`Show ${tile.name}`} testID={`resolution-preview-${tile.optionId}`} mark={Magnifier} tone="bone" onPress={onPreview} />
        </View>
      ) : null}
    </View>
  );
}
