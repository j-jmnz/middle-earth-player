// The other player's deck in the waiting room (docs/design-system.md, Online play): a paper sheet titled with their name, the Open hands line, the heroes and the deck's cards as pictures in a grid, each with its name and its
// copies, and Close. A tap on a card opens the card large over the sheet (the lists' preview, pool/list-preview.tsx). It sits on the same frame as the player's name sheet. Shown only while the table has Open hands on and the other
// seat has sent its deck.
import { printedName } from "../../play/cards/spanish/card-names";
import { inArray } from "drizzle-orm";
import { useState } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";

import { cards } from "../../catalog/schema";
import { Chip, PaperSheet, TextButton } from "../kit/chrome";
import { SheetModal } from "../kit/sheet-modal";
import { useDatabases } from "../data/databases";
import { RowCardImage } from "../images/picture";
import { shownCardImage } from "../images/policy";
import { remotePictureUrl } from "../images/remote";
import { usePictureFor } from "../images/lookup";
import { useListPreview } from "../pool/list-preview";
import { cardCorner } from "../../ui/card-corner";
import { Text } from "../../ui/text";
import { useUiScale } from "../../ui/ui-scale";
import type { DeckRow } from "./deck-view";
import { useNight } from "./sheets";
import { deckCardLabel, deckSheetTitle, deckTitle, heroesTitle } from "./words";
import { useWords } from "../../ui/words";

// The sheet's share of the window's height: the header and the grid scroll and Close stays in view.
const SHEET_SHARE = 0.86;
// A card tile's picture: a card's shape (63 by 88 mm) at this width.
const TILE_WIDTH = 84;
const TILE_HEIGHT = Math.round((TILE_WIDTH * 88) / 63);

type Picture = { uri: string } | number;

function Tile({ row, imagesrc, night, testID, onOpen }: { row: DeckRow; imagesrc: string | null; night: boolean; testID: string; onOpen: (code: string, name: string, source: Picture | null) => void }) {
  const s = useUiScale();
  const w = useWords();
  const { cached, bundled } = usePictureFor(row.code);
  const { source } = shownCardImage({ cached, imagesrc, bundled });
  const remote = !source && imagesrc ? remotePictureUrl(imagesrc) : null;
  const picture: Picture | null = source ?? (remote ? { uri: remote } : null);
  const width = TILE_WIDTH * s;
  const height = TILE_HEIGHT * s;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={deckCardLabel(row.shownName ?? row.name, row.line, row.copies)} accessibilityHint={w.onShowsCardLarge} onPress={() => onOpen(row.code, row.name, picture)} style={{ width }}>
      {({ pressed }) => (
        <>
          <View className="overflow-hidden bg-raised" style={{ width, height, borderRadius: cardCorner(width, height), opacity: pressed ? 0.8 : 1 }}>
            {picture ? <RowCardImage code={row.code} source={picture} width={width} height={height} /> : null}
            {row.copies > 1 ? (
              <View pointerEvents="none" style={{ position: "absolute", right: 4 * s, bottom: 4 * s }}>
                <Chip onArt label={`×${row.copies}`} testID={`${testID}-copies`} />
              </View>
            ) : null}
          </View>
          <Text {...printedName(row.shownName ?? row.name, row.name)} numberOfLines={2} className={`mt-1 text-label ${night ? "text-bone" : "text-ink"}`}>
            {row.shownName ?? row.name}
          </Text>
        </>
      )}
    </Pressable>
  );
}

function Grid({ rows, pictures, night, prefix, onOpen }: { rows: readonly DeckRow[]; pictures: ReadonlyMap<string, string | null>; night: boolean; prefix: string; onOpen: (code: string, name: string, source: Picture | null) => void }) {
  const s = useUiScale();
  return (
    <View className="flex-row flex-wrap" style={{ columnGap: 10 * s, rowGap: 12 * s }}>
      {rows.map((row) => (
        <Tile key={row.code} row={row} imagesrc={pictures.get(row.code) ?? null} night={night} testID={`${prefix}-${row.code}`} onOpen={onOpen} />
      ))}
    </View>
  );
}

export function DeckSheet({ name, heroes, deck, count, onClose }: { name: string; heroes: readonly DeckRow[]; deck: readonly DeckRow[]; count: number; onClose: () => void }) {
  const w = useWords();
  const night = useNight();
  const { height } = useWindowDimensions();
  const { catalog } = useDatabases();
  // No Details: it would push the card screen and leave the waiting room.
  const preview = useListPreview({ details: false });
  // Each card's picture address, read once for the sheet in one query.
  const [pictures] = useState(() => {
    const codes = [...heroes, ...deck].map((row) => row.code);
    const found = codes.length === 0 ? [] : catalog.select({ code: cards.code, imagesrc: cards.imagesrc }).from(cards).where(inArray(cards.code, codes)).all();
    return new Map(found.map((row) => [row.code, row.imagesrc]));
  });
  return (
    <SheetModal visible onRequestClose={onClose} scrimLabel={w.onShowDeckClose} overlay={preview.overlay}>
      <View testID="online-deck-sheet" collapsable={false}>
        <PaperSheet
          title={deckSheetTitle(name, w)}
          night={night}
          maxHeight={height * SHEET_SHARE}
          footer={
            <View className="mt-3 items-center">
              <TextButton testID="online-deck-sheet-close" label={w.onShowDeckClose} tone={night ? "accent" : "ink"} onPress={onClose} />
            </View>
          }
        >
          <Text accessibilityRole="header" className={`mt-4 mb-2 font-display text-heading ${night ? "text-accent" : "text-inkLabel"}`}>
            {heroesTitle(heroes.length, w)}
          </Text>
          <Grid rows={heroes} pictures={pictures} night={night} prefix="online-deck-hero" onOpen={preview.open} />
          <Text accessibilityRole="header" className={`mt-4 mb-2 font-display text-heading ${night ? "text-accent" : "text-inkLabel"}`}>
            {deckTitle(count, w)}
          </Text>
          <Grid rows={deck} pictures={pictures} night={night} prefix="online-deck-card" onOpen={preview.open} />
        </PaperSheet>
      </View>
    </SheetModal>
  );
}
