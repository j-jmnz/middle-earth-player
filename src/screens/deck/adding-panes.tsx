// The deck editor's Add cards in an expanded window (docs/design-system.md, Deck builder): the pool at the left and the deck's card list
// at the right with Done and Save, so the deck stays in view while the player adds. The deck's button (the list mark and the deck's
// count against its size) at the end of the pool's pile row shows and hides the list; hidden, the pool takes the whole width and Done
// moves beside the button. On a short window (a phone on its side) the list opens hidden, and the pool's controls are one toolbar that
// Back starts and the Unsaved chip, the deck's button and Done end, over a line with the count and Grid / List.
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SecondaryButton, TwoPane } from "../kit/chrome";
import { ListMark } from "../kit/chrome-marks";
import { usePalette } from "../kit/palette-hook";
import { ToastView } from "../kit/toast-view";
import { CardPoolBody, type PoolTypeRequest } from "../pool/card-pool";
import type { PictureSource } from "../../play/canvas/table-canvas-types";
import { DeckCardList, HoveredCard } from "./card-list";
import { useDeckDraft } from "./draft";
import { deckMinimum, useCasualDecks } from "./minimum";
import { deckCardCount } from "./status";
import { useDatabases } from "../data/databases";
import { poolOf } from "../pool/cache";
import { useTopInset } from "../nav/use-top-inset";
import { useSizeClass } from "../../ui/use-size-class";
import { Text } from "../../ui/text";
import { useWords } from "../../ui/words";

// The deck's side pane, in Medium's points, in the editor and while adding: the other pane takes the rest.
export const DECK_SIDE_RANGE = { min: 360, max: 420 };
// On a short window the list may be narrower, so the toolbar beside it keeps room for the search.
const SHORT_SIDE_RANGE = { min: 300, max: 420 };
// The room the floating Back takes at the top of a pane, under the top inset, in points.
export const BACK_ROOM = 56 + 8;
// The picture a hover on the deck list shows over the pool, in points.
const HOVER_CARD_WIDTH = 240;

export function AddingPanes({
  typeRequest,
  onPreview,
  onDone,
  backButton,
  unsaved,
  navBar,
  actionBar,
}: {
  typeRequest: PoolTypeRequest | null;
  onPreview: (code: string, name: string, source: PictureSource | null) => void;
  onDone: () => void;
  // Back as a plain button, for the pool's row on a short window.
  backButton: ReactNode;
  // The Unsaved chip while there are unsaved changes, for that row too.
  unsaved: ReactNode;
  // Back floating over the pool, with its shade and the Unsaved chip, on a taller window.
  navBar: ReactNode;
  // Whether the deck is ready, and Save deck.
  actionBar: ReactNode;
}) {
  const w = useWords();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const top = useTopInset();
  const { short, s } = useSizeClass();
  const name = useDeckDraft((current) => current.name);
  // Hidden at first on a short window, where the pool needs the width; shown at first elsewhere.
  const [listOpen, setListOpen] = useState(!short);
  // The deck's count against its size (50, or the casual size), as the bar on a phone shows it.
  const heroes = useDeckDraft((current) => current.heroes);
  const cards = useDeckDraft((current) => current.cards);
  const { catalog } = useDatabases();
  const count = deckCardCount(cards, poolOf(catalog).everyByCode);
  const minimum = deckMinimum({ heroes, cards }, useCasualDecks());
  const listButton = (
    <SecondaryButton
      testID="deck-list-toggle"
      label={`${count} / ${minimum}`}
      accessibilityLabel={w.a11yDeckCount({ action: listOpen ? w.dkHideDeck : w.dkShowDeck, count, minimum })}
      expanded={listOpen}
      lit={listOpen}
      leading={(color) => <ListMark color={color} size={14} />}
      onPress={() => setListOpen((open) => !open)}
    />
  );
  const pileEnd = (
    <>
      {/* With the list open, Save in it says whether there is anything to save. */}
      {short && !listOpen ? unsaved : null}
      {listButton}
      {listOpen ? null : <SecondaryButton testID="deck-add" label={w.doneButton} onPress={onDone} />}
    </>
  );
  const poolTop = short ? top + 8 * s : top + BACK_ROOM * s;
  return (
    <TwoPane
      kind="list-detail"
      range={short ? SHORT_SIDE_RANGE : DECK_SIDE_RANGE}
      side="end"
      start={
        <>
          <View className="min-h-0 flex-1" style={{ paddingTop: poolTop, paddingLeft: 24 * s + insets.left, paddingRight: listOpen ? 0 : 24 * s + insets.right }}>
            <CardPoolBody adding startType={typeRequest?.type ?? null} typeRequest={typeRequest} onPreview={onPreview} short={short} pileLead={short ? backButton : null} pileEnd={pileEnd} />
          </View>
          {/* With a mouse, the picture of the deck list's row under the pointer, at the pool's right edge, level with the row. */}
          {listOpen ? (
            <View pointerEvents="none" className="absolute bottom-0 right-0 top-0" style={{ width: HOVER_CARD_WIDTH * s }}>
              <HoveredCard width={HOVER_CARD_WIDTH * s} top={poolTop} />
            </View>
          ) : null}
          {short ? null : navBar}
          {/* The toasts of + and −, with Undo, at the pool's foot: one view in one place, so the list button never drops a toast. */}
          <View style={{ paddingLeft: 24 * s + insets.left, paddingRight: listOpen ? 0 : 24 * s + insets.right, paddingBottom: insets.bottom }}>
            <ToastView />
          </View>
        </>
      }
      end={
        listOpen ? (
          <View testID="deck-list-pane" className="min-h-0 flex-1" style={{ paddingTop: top + 12 * s, paddingRight: insets.right, borderLeftWidth: 1, borderLeftColor: palette.hairline }}>
            <View className="flex-row items-center" style={{ gap: 8 * s, paddingHorizontal: 24 * s }}>
              <Text accessibilityRole="header" className="min-w-0 flex-1 font-display text-title text-bone" numberOfLines={short ? 1 : 2}>
                {name.trim() || w.dkNewDeck}
              </Text>
              <SecondaryButton testID="deck-add" label={w.doneButton} onPress={onDone} />
            </View>
            <DeckCardList onPreview={onPreview} padding={24 * s} top={8 * s} count hover />
            <View style={{ paddingHorizontal: 24 * s }}>{actionBar}</View>
          </View>
        ) : null
      }
    />
  );
}
