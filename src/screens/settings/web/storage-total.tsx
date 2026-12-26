// The head of the web app's Storage page (docs/design-system.md, Pictures on this device): how much the downloads weigh on this device, one bar split by kind, a legend that says each kind's
// size in words, and the sentence that the games and the decks are not here. The three tones are steps of one token, so their order of weight holds on both themes (faint is as dark as
// the accent on the light one): the accent for the card pictures, at 55% for the music and at 30% for the booklets, with a 2 pt gap of the track between two segments; the legend's dots are the same tones and it names each, so colour is never
// the only signal.
import { View } from "react-native";

import { Text } from "../../../ui/text";
import { useUiScale } from "../../../ui/ui-scale";
import { sizeWords } from "../../images/storage/plan";
import { useWords, type Words } from "../../../ui/words";
import { shareTotal, shareWidths, type Shares } from "../../images/storage/rows";
import { removeAllLine } from "../../images/web/words";
import { Label } from "../../kit/chrome";
import { withAlphaHex } from "../../../ui/tokens";
import { usePalette } from "../../kit/palette-hook";

const KINDS = ["pictures", "music", "booklets"] as const;
const kindName = (w: Words, id: (typeof KINDS)[number]): string => (id === "pictures" ? w.storageKindPictures : id === "music" ? w.storageKindMusic : w.storageKindBooklets);

// The music's and the booklets' tones are the accent at these alphas over the page, and the gap between two segments shows the track.
const MUSIC_ALPHA = 0.55;
const BOOKLETS_ALPHA = 0.3;
const SEGMENT_GAP = 2;

/** `empty`: the build's size list is read and nothing is downloaded; one sentence says it, in place of a zero for the total and for each kind. */
export function StorageTotal({ shares, empty }: { shares: Shares; empty: boolean }) {
  const s = useUiScale();
  const w = useWords();
  const palette = usePalette();
  const tone = { pictures: palette.accent, music: withAlphaHex(palette.accent, MUSIC_ALPHA), booklets: withAlphaHex(palette.accent, BOOKLETS_ALPHA) };
  const widths = shareWidths(shares);
  const total = shareTotal(shares);
  if (empty) {
    return (
      <View testID="storage-total" style={{ gap: 6 * s, paddingVertical: 6 * s }}>
        <Label testID="storage-total-none">{removeAllLine(0, w)}</Label>
        <Label testID="storage-not-here">{w.storageNotHere}</Label>
      </View>
    );
  }
  return (
    <View testID="storage-total" style={{ gap: 6 * s, paddingVertical: 6 * s }}>
      <View className="flex-row flex-wrap items-end" style={{ columnGap: 8 * s }}>
        <Text testID="storage-total-size" className="font-display text-title text-bone">
          {sizeWords(total, w)}
        </Text>
        <Label>{w.storageOnDevice}</Label>
      </View>
      <View className="flex-row overflow-hidden rounded-control" style={{ height: 6, gap: SEGMENT_GAP, backgroundColor: withAlphaHex(palette.bone, 0.08) }} importantForAccessibility="no-hide-descendants">
        {/* Each segment grows by its whole percent (they add to 100), so the gaps between them take no share from any. */}
        {KINDS.map((kind) => (widths[kind] > 0 ? <View key={kind} style={{ height: 6, flexGrow: widths[kind], flexBasis: 0, backgroundColor: tone[kind] }} /> : null))}
      </View>
      <View testID="storage-total-legend" className="flex-row flex-wrap" style={{ columnGap: 16 * s, rowGap: 2 * s }}>
        {KINDS.map((kind) => (
          <View key={kind} className="flex-row items-center" style={{ gap: 6 * s }}>
            <View className="rounded-control" style={{ width: 8, height: 8, backgroundColor: tone[kind] }} />
            <Label testID={`storage-total-${kind}`}>{`${kindName(w, kind)} ${shares[kind] === 0 ? w.sizeMb({ megabytes: 0 }) : sizeWords(shares[kind], w)}`}</Label>
          </View>
        ))}
      </View>
      <Label testID="storage-not-here">{w.storageNotHere}</Label>
    </View>
  );
}
