// A feat's sheet (docs/design-system-feats.md, A feat's sheet): a parchment `PaperSheet` in a `SheetModal`, opened from a shelf cell, a row, Latest or a Feats earned row, closed with Done, the scrim, Back or the
// escape gesture. Centred, top to bottom: the picture on its seat (144), the tier and state, the name, the condition. An earned feat adds its record (the date, the scenario, the decks, the game) and See this
// game in History; a feat ahead its progress and four lines. The sheet scrolls under a pinned Done; at 200% text the rows stack. The model is built by `earnedModel` and `aheadModel` (pure, sheet-model.ts).
import { useWindowDimensions, View } from "react-native";

import { Text } from "../../ui/text";
import { useUiScale } from "../../ui/ui-scale";
import { withAlphaHex } from "../../ui/tokens";
import { useSizeClass } from "../../ui/use-size-class";
import { PaperSheet, PrimaryButton, TextButton } from "../kit/chrome";
import { usePalette } from "../kit/palette-hook";
import { SheetModal } from "../kit/sheet-modal";
import { FeatPicture } from "./picture";
import type { SheetModel } from "./sheet-model";
import { isCounted, progressWords, sheetEyebrow } from "./words";

// The sheet's height as a share of the window's, so Done is on screen whatever the window.
const SHEET_SHARE = 0.9;

/** The bar of a feat's progress on paper: ink on a faint ink track. */
function PaperBar({ value, max }: { value: number; max: number }) {
  const palette = usePalette();
  const share = max <= 0 ? 0 : Math.max(0, Math.min(1, value / max));
  return (
    <View className="overflow-hidden rounded-control" style={{ height: 3, backgroundColor: withAlphaHex(palette.inkLine, 0.25) }} importantForAccessibility="no-hide-descendants">
      <View className="rounded-control" style={{ height: 3, width: `${Math.round(share * 100)}%`, backgroundColor: palette.ink }} />
    </View>
  );
}

/** One record row: the label at the left in muted ink, the value at the right in ink, a rule under it at 25%. Stacked, label over value, at large text. */
function Row({ label, value, stacked, first }: { label: string; value: string; stacked: boolean; first: boolean }) {
  const s = useUiScale();
  const palette = usePalette();
  return (
    <View testID={`feat-sheet-row-${label.toLowerCase().replace(/[^a-z]+/g, "-")}`} style={{ paddingVertical: 10 * s, gap: 2 * s, flexDirection: stacked ? "column" : "row", justifyContent: "space-between", borderTopWidth: first ? 0 : 1, borderTopColor: withAlphaHex(palette.inkLine, 0.25) }}>
      <Text className="text-label text-inkMuted" style={stacked ? undefined : { flexShrink: 0, maxWidth: "45%" }}>
        {label}
      </Text>
      <Text className="text-label text-ink" style={stacked ? undefined : { flex: 1, textAlign: "right" }}>
        {value}
      </Text>
    </View>
  );
}

export function FeatSheet({ model, onClose, onHistory }: { model: SheetModel; onClose: () => void; onHistory: (history: NonNullable<SheetModel["history"]>) => void }) {
  const { height } = useWindowDimensions();
  const { fontScale } = useWindowDimensions();
  const { s } = useSizeClass();
  const { feat } = model;
  const stacked = fontScale >= 1.5 || s >= 1.3;
  return (
    <SheetModal visible onRequestClose={onClose} scrimLabel="Close the feat">
      <PaperSheet
        step={sheetEyebrow(feat, model.earned)}
        title={feat.name}
        maxHeight={height * SHEET_SHARE}
        lead={<FeatPicture id={feat.id} tier={feat.tier} size={144} locked={!model.earned} testID="feat-sheet-picture" />}
        footer={
          <View className="mt-4">
            <PrimaryButton testID="feat-done" label="Done" surface="paper" onPress={onClose} />
          </View>
        }
      >
        <Text testID="feat-sheet-condition" className="text-center text-body text-inkMuted">
          {feat.description}
        </Text>
        {isCounted(model.progress) ? (
          <View testID="feat-sheet-progress" className="mt-4" accessible accessibilityLabel={progressWords(feat, model.progress)}>
            <PaperBar value={model.progress.have} max={model.progress.need} />
            <View className="mt-1 flex-row justify-between" style={{ gap: 8 }}>
              <Text className="text-label text-ink">{progressWords(feat, model.progress)}</Text>
            </View>
          </View>
        ) : null}
        <View className="mt-4">
          {model.rows.map((row, at) => (
            <Row key={row.label} label={row.label} value={row.value} stacked={stacked} first={at === 0} />
          ))}
        </View>
        {model.history ? (
          <View className="mt-1 items-center">
            <TextButton testID="feat-history" label="See this game in History" tone="ink" onPress={() => model.history && onHistory(model.history)} />
          </View>
        ) : null}
      </PaperSheet>
    </SheetModal>
  );
}
