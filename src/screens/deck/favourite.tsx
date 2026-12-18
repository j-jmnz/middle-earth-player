// The favourite star of the deck list (docs/design-system.md, Decks): a 44 pt button on each deck of the Decks tab, filled when the
// deck is a favourite and outlined when it is not, and the same star on the Favourites chip. The shape says the state, not the colour
// alone, and a screen reader hears a switch that is on or off.
import { Pressable, View } from "react-native";

import { usePalette } from "../kit/palette-hook";
import { withAlphaHex } from "../../ui/tokens";
import { useUiScale } from "../../ui/ui-scale";
import { withSound } from "../../ui/sound/sound";
import { Text } from "../../ui/text";
import { useWords } from "../../ui/words";

/** The star as text: filled (★) when on, outlined (☆) when off. Decorative: its button or chip says what it is. */
export function StarGlyph({ on, size, color }: { on: boolean; size: number; color?: string }) {
  const palette = usePalette();
  const s = useUiScale();
  const tint = color ?? (on ? palette.accentHigh : palette.muted);
  return (
    <Text importantForAccessibility="no" accessibilityElementsHidden style={{ color: tint, fontSize: size * s, lineHeight: size * 1.2 * s }}>
      {on ? "★" : "☆"}
    </Text>
  );
}

/**
 * Stars or unstars one deck. `onArt` sits it on the cover's paintings, over a round wash of the ground so it reads on any picture;
 * otherwise it stands in a row with no wash.
 */
export function FavouriteButton({ name, on, onToggle, onArt = false, testID }: { name: string; on: boolean; onToggle: () => void; onArt?: boolean; testID: string }) {
  const palette = usePalette();
  const s = useUiScale();
  const w = useWords();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      aria-checked={on}
      accessibilityLabel={w.a11yFavourite({ name })}
      onPress={withSound(onToggle, on ? "ui.toggle-off" : "ui.toggle-on")}
      hitSlop={4}
      className="min-h-touch min-w-touch items-center justify-center"
    >
      <View className="items-center justify-center" style={{ width: 36 * s, height: 36 * s, borderRadius: 18 * s, backgroundColor: onArt ? withAlphaHex(palette.night, 0.72) : undefined }}>
        <StarGlyph on={on} size={20} />
      </View>
    </Pressable>
  );
}
