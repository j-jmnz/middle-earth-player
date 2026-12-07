// The head of the web app's Storage page (docs/design-system.md, Pictures on this device): how much the downloads weigh on this device, one bar split by kind, a legend that says each kind's
// size in words, and the sentence that the games and the decks are not here. The three tones are steps of one token, so their order of weight holds on both themes (faint is as dark as
// the accent on the light one): the accent for the card pictures, at 55% for the music and at 30% for the booklets, with a 2 pt gap of the track between two segments; the legend's dots are the same tones and it names each, so colour is never
// the only signal.
import { View } from "react-native";

import { Text } from "../../../ui/text";
import { useUiScale } from "../../../ui/ui-scale";
import { sizeWords } from "../../images/storage/plan";
import { shareTotal, shareWidths, type Shares } from "../../images/storage/rows";
import { NOT_HERE_LINE } from "../../images/web/words";
import { Label } from "../../kit/chrome";
import { withAlphaHex } from "../../../ui/tokens";
import { usePalette } from "../../kit/palette-hook";

const KINDS = [
  { id: "pictures", name: "Card pictures" },
  { id: "music", name: "Music" },
  { id: "booklets", name: "Booklets" },
] as const;

// The music's and the booklets' tones are the accent at these alphas over the page, and the gap between two segments shows the track.
const MUSIC_ALPHA = 0.55;
const BOOKLETS_ALPHA = 0.3;
const SEGMENT_GAP = 2;

export function StorageTotal({ shares }: { shares: Shares }) {
  const s = useUiScale();
  const palette = usePalette();
  const tone = { pictures: palette.accent, music: withAlphaHex(palette.accent, MUSIC_ALPHA), booklets: withAlphaHex(palette.accent, BOOKLETS_ALPHA) };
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
      <View className="flex-row overflow-hidden rounded-control" style={{ height: 6, gap: SEGMENT_GAP, backgroundColor: withAlphaHex(palette.bone, 0.08) }} importantForAccessibility="no-hide-descendants">
        {/* Each segment grows by its whole percent (they add to 100), so the gaps between them take no share from any. */}
        {KINDS.map((kind) => (widths[kind.id] > 0 ? <View key={kind.id} style={{ height: 6, flexGrow: widths[kind.id], flexBasis: 0, backgroundColor: tone[kind.id] }} /> : null))}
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
