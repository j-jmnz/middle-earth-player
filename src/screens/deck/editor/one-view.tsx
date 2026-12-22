// The deck editor in a large window with room (docs/design-system.md, Deck builder): one view. The deck's head, with its cost curve and
// Save, at the left; the pool adding to the deck in the middle; the deck's card list at the right. No Add cards and no Done: nothing
// is swapped. All three read the one draft store.
import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { usePalette } from "../../kit/palette-hook";
import { ToastView } from "../../kit/toast-view";
import { useTopInset } from "../../nav/use-top-inset";
import { CardPoolBody, type PoolTypeRequest } from "../../pool/card-pool";
import type { PictureSource } from "../../../play/canvas/table-canvas-types";
import { useUiScale } from "../../../ui/ui-scale";
import { DeckCardList, HoveredCard, type DeckCardListProps } from "../card-list";
import type { OneViewColumns } from "./editor-columns";

// The picture a hover on the deck list shows over the pool, in points.
const HOVER_CARD_WIDTH = 240;

export function OneViewEditor({
  columns,
  header,
  foot,
  navBar,
  onHeadScroll,
  typeRequest,
  onPreview,
  noteOf,
  sideNote,
}: {
  columns: OneViewColumns;
  // The deck's head (DeckGlance), and the bar with whether the deck is ready and Save.
  header: ReactNode;
  foot: ReactNode;
  // Back floating over the head, with its shade and the Unsaved chip.
  navBar: ReactNode;
  onHeadScroll: (offset: number) => void;
  typeRequest: PoolTypeRequest | null;
  onPreview: (code: string, name: string, source: PictureSource | null) => void;
  noteOf: DeckCardListProps["noteOf"];
  sideNote: string | null;
}) {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const top = useTopInset();
  const s = useUiScale();
  const under = top + 12 * s;
  return (
    <View testID="deck-one-view" className="min-h-0 flex-1 flex-row" style={{ gap: columns.gap }}>
      <View style={{ width: columns.glance + insets.left }}>
        <ScrollView className="min-h-0 flex-1" contentContainerStyle={{ paddingLeft: 24 * s + insets.left, paddingBottom: 16 * s }} showsVerticalScrollIndicator={false} scrollEventThrottle={64} onScroll={(event) => onHeadScroll(event.nativeEvent.contentOffset.y)}>
          {header}
        </ScrollView>
        <View style={{ paddingLeft: 24 * s + insets.left }}>{foot}</View>
        {navBar}
      </View>
      <View className="min-h-0 min-w-0 flex-1">
        <View className="min-h-0 flex-1" style={{ paddingTop: under }}>
          <CardPoolBody adding startType={typeRequest?.type ?? null} typeRequest={typeRequest} onPreview={onPreview} />
        </View>
        {/* With a mouse, the picture of the deck list's row under the pointer, at the pool's right edge, level with the row. */}
        <View pointerEvents="none" className="absolute bottom-0 right-0 top-0" style={{ width: HOVER_CARD_WIDTH * s }}>
          <HoveredCard width={HOVER_CARD_WIDTH * s} top={under} />
        </View>
        <View style={{ paddingBottom: insets.bottom }}>
          <ToastView />
        </View>
      </View>
      <View testID="deck-list-pane" className="min-h-0" style={{ width: columns.list + insets.right, paddingTop: under, paddingRight: insets.right, paddingBottom: insets.bottom, borderLeftWidth: 1, borderLeftColor: palette.hairline }}>
        <DeckCardList onPreview={onPreview} padding={16 * s} count hover move noteOf={noteOf} sideNote={sideNote} />
      </View>
    </View>
  );
}
