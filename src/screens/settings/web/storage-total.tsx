// The head of the web app's Storage page (docs/design-system.md, Pictures on this device): how much the downloads weigh on this device, one bar split by kind, a legend that says each kind's
// size in words, and the sentence that the games and the decks are not here. The three tones are existing tokens: accent for the card pictures, moon for the music, faint for the booklets; the
// legend names each, so colour is never the only signal.
import { View } from "react-native";

import { Text } from "../../../ui/text";
import { useUiScale } from "../../../ui/ui-scale";
import { sizeWords } from "../../images/web/plan";
import { shareTotal, shareWidths, type Shares } from "../../images/web/rows";
import { NOT_HERE_LINE } from "../../images/web/words";
import { Label } from "../../kit/chrome";
import { withAlphaHex } from "../../../ui/tokens";
import { usePalette } from "../../kit/palette-hook";

const KINDS = [
  { id: "pictures", name: "Card pictures" },
  { id: "music", name: "Music" },
  { id: "booklets", name: "Booklets" },
] as const;

export function StorageTotal({ shares }: { shares: Shares }) {
  const s = useUiScale();
  const palette = usePalette();
  const tone = { pictures: palette.accent, music: palette.moon, booklets: palette.faint };
  const widths = shareWidths(shares);
  const total = shareTotal(shares);
  return (
    <View testID="storage-total" style={{ gap: 6 * s, paddingVertical: 6 * s }}>
      <View className="flex-row flex-wrap items-end" style={{ columnGap: 8 * s }}>
        <Text testID="storage-total-size" className="font-display text-title text-bone">
          {total === 0 ? "0 MB" : sizeWords(total)}
        </Text>
        <Label>on this device</Label>
      </View>
      <View className="flex-row overflow-hidden rounded-control" style={{ height: 6, backgroundColor: withAlphaHex(palette.bone, 0.08) }} importantForAccessibility="no-hide-descendants">
        {KINDS.map((kind) => (widths[kind.id] > 0 ? <View key={kind.id} style={{ height: 6, width: `${widths[kind.id]}%`, backgroundColor: tone[kind.id] }} /> : null))}
      </View>
      <View testID="storage-total-legend" className="flex-row flex-wrap" style={{ columnGap: 16 * s, rowGap: 2 * s }}>
        {KINDS.map((kind) => (
          <View key={kind.id} className="flex-row items-center" style={{ gap: 6 * s }}>
            <View className="rounded-control" style={{ width: 8, height: 8, backgroundColor: tone[kind.id] }} />
            <Label testID={`storage-total-${kind.id}`}>{`${kind.name} ${shares[kind.id] === 0 ? "0 MB" : sizeWords(shares[kind.id])}`}</Label>
          </View>
        ))}
      </View>
      <Label testID="storage-not-here">{NOT_HERE_LINE}</Label>
    </View>
  );
}
