// A choice tile of the Resolution (docs/design-system.md, Resolution and standalone outcome): a radio with the card's picture, its
// name and its tag. A tile with a card also opens it in the card preview (issue #358): the small round View card button on the tile's
// top corner, or a long press on the tile. The button stands beside the radio, not in it, so a tap on the rest of the tile still picks it.
import { useState } from "react";
import { Platform, Pressable, View } from "react-native";

import type { ResolutionTile } from "../../campaign/resolution-view";
import { longPressA11y } from "../../ui/long-press-action";
import { glassSurface, selectedRingOf, tileSurface } from "../../ui/surfaces";
import { withSound } from "../../ui/sound/sound";
import { Text } from "../../ui/text";
import { useWords } from "../../ui/words";
import { useTableTokens } from "../../ui/use-table-tokens";
import { touchSlop, useUiScale } from "../../ui/ui-scale";
import { CardThumb } from "../images/picture";
import { Magnifier } from "../kit/chrome-marks";

export function ResolutionChoiceTile({ tile, selected, imagesrc, onPress, onPreview }: { tile: ResolutionTile; selected: boolean; imagesrc: string | null; onPress: () => void; onPreview: (() => void) | null }) {
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  const label = tile.label;
  // A tile with no card (the campaign log line) is a row of its own across the group, in body type: a sentence does not fit a card's cell.
  const wide = tile.wide === true;
  // The picture is 72 pt wide, narrowed only when the tile is too narrow to hold it between two discs' room (a large UI scale, a narrow
  // phone), so the View card disc never covers it.
  const [tileWidth, setTileWidth] = useState(0);
  const room = onPreview && tileWidth > 0 ? tileWidth - 2 * (DISC * s + 2 * INSET * s) : Number.POSITIVE_INFINITY;
  const thumbWidth = Math.max(40 * s, Math.min(72 * s, room));
  return (
    // Two tiles a row: a boon offered on each hero makes a longer list than one row holds. An odd last tile keeps the two-column width.
    <View
      style={wide ? { width: "100%" } : { flexBasis: "46%", flexGrow: 1, maxWidth: "50%" }}
      onLayout={(event) => {
        const next = Math.floor(event.nativeEvent.layout.width);
        setTileWidth((current) => (current === next ? current : next));
      }}
    >
      <Pressable
        testID={`resolution-choice-${tile.optionId}`}
        collapsable={false}
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        aria-checked={selected}
        accessibilityLabel={`${label}${tile.tag ? `, ${tile.tag}` : ""}`}
        onPress={onPress}
        {...(onPreview ? { onLongPress: onPreview, delayLongPress: 350, ...longPressA11y(w.a11yShowCard, onPreview, w) } : {})}
      >
        {({ pressed }) => (
          <View
            className={wide ? "min-h-14 justify-center rounded-item px-4 py-3" : "min-h-14 items-center rounded-item p-3"}
            style={{ ...tileSurface(pressed, t), ...(selected ? { boxShadow: selectedRingOf(t) } : {}) }}
          >
            {tile.code ? <CardThumb code={tile.code} imagesrc={imagesrc} width={thumbWidth} height={(thumbWidth * 100) / 72} /> : null}
            {wide ? (
              <Text className={`text-body ${selected ? "font-semibold text-accentHigh" : "text-bone"}`}>{label}</Text>
            ) : (
              <Text className={`mt-2.5 text-center font-display text-heading ${selected ? "text-accentHigh" : "text-bone"}`}>{label}</Text>
            )}
            {tile.tag ? <Text className="mt-0.5 text-center text-label text-muted">{tile.tag}</Text> : null}
            {selected ? <Text className={wide ? "mt-0.5 text-label font-semibold text-accentHigh" : "mt-0.5 text-center text-label font-semibold text-accentHigh"}>{w.selectedMark}</Text> : null}
          </View>
        )}
      </Pressable>
      {onPreview ? <PreviewMark label={w.a11yShowNamed({ name: label })} testID={`resolution-preview-${tile.optionId}`} onPress={onPreview} /> : null}
    </View>
  );
}

// The disc is drawn small, so it stays off the card's picture at every UI scale, and its touch area is grown to the 44 pt floor
// (touchSlop). VoiceOver and TalkBack skip it: the radio's own Show card action opens the same preview, and the choice group stays
// radios only. On the web and the desktop it stays a labelled button a keyboard reaches, since a keyboard cannot long-press.
// The disc's size and its inset from the tile's corner, at Medium.
const DISC = 30;
const INSET = 4;
const NATIVE_HIDDEN = Platform.OS === "web" ? {} : { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" as const };

function PreviewMark({ label, testID, onPress }: { label: string; testID: string; onPress: () => void }) {
  const t = useTableTokens();
  const s = useUiScale();
  const size = DISC * s;
  const slop = touchSlop(s, size);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={{ top: slop, bottom: slop, left: slop, right: slop }}
      onPress={withSound(onPress, "ui.open")}
      {...NATIVE_HIDDEN}
      style={{ position: "absolute", top: INSET * s, right: INSET * s, width: size, height: size, borderRadius: size / 2 }}
    >
      {/* The surface is a view inside: NativeWind replaces a style function on a Pressable with an empty style on the phone. */}
      {({ pressed }) => (
        <View style={{ flexGrow: 1, borderRadius: size / 2, alignItems: "center", justifyContent: "center", ...glassSurface(pressed, t) }}>
          <Magnifier color={t.bone} />
        </View>
      )}
    </Pressable>
  );
}
