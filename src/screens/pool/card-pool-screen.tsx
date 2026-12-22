// The card pool on its own route (docs/design-system.md, Card pool; Deck builder): the Cards tab, or the pool the deck editor pushes on
// a phone. It wraps `CardPoolBody` (pool/card-pool.tsx) in a Screen with the screen's header, the toast and the long-press preview,
// and, while adding, the bar with the deck's count, Show deck and Done.
import { useMemo, useState, type ReactNode } from "react";
import { View } from "react-native";

import { ActionBar, IconButton, PrimaryButton, ProgressBar, Screen, SecondaryButton } from "../kit/chrome";
import { useDeckDraft } from "../deck/draft";
import { deckMinimum, useCasualDecks } from "../deck/minimum";
import { DeckCardList } from "../deck/card-list";
import { DeckListButton } from "../deck/deck-list-button";
import { cardCopies, deckCardCount, deckCountLine, deckLootRule, sideDeckLine } from "../deck/status";
import { lootCodes } from "../../catalog/loot";
import { useDatabases } from "../data/databases";
import { useListPreview } from "./list-preview";
import { poolOf } from "./cache";
import { CardPoolBody } from "./card-pool";
import { ToastView } from "../kit/toast-view";
import { usePalette } from "../kit/palette-hook";
import { useUiScale } from "../../ui/ui-scale";
import { useSizeClass } from "../../ui/use-size-class";
import { Text } from "../../ui/text";
import { useWords } from "../../ui/words";

// The share of the window's height the deck list takes under the pool while it is open.
const DECK_LIST_SHARE = 0.35;
// The least window height, in points, that splits the pool and the deck list (a 390 × 844 phone does; 375 × 667 does not).
const SPLIT_MIN_HEIGHT = 760;

// The pool on its own route: the Cards tab, or the pool the deck editor pushes on a phone. `header` is the screen's top: the tab's
// title, or the editor's NavBar naming the deck. Adding, a bar shows the deck's count against 50 (or the side deck's count) beside Show
// deck and Done, and every change is said in a toast with Undo. Show deck opens the deck's cards under the pool, or in its place on a
// short window, so the deck stays in view while the player adds. On a short window (a phone on its side) the header and the bar give
// their height to the cards: the pool's controls are one toolbar that Back starts and the deck's button and Done end, as in the deck
// editor's Add cards (deck/editor/adding-panes.tsx).
export function CardPool({
  adding,
  header,
  startType = null,
  startPack = null,
  onDone,
}: {
  adding: boolean;
  header: ReactNode;
  startType?: string | null;
  startPack?: string | null;
  onDone?: () => void;
}) {
  const heroes = useDeckDraft((current) => current.heroes);
  const deckCards = useDeckDraft((current) => current.cards);
  const sideCards = useDeckDraft((current) => current.side);
  const name = useDeckDraft((current) => current.name);
  const minimum = deckMinimum({ heroes, cards: deckCards }, useCasualDecks());
  const side = useDeckDraft((current) => current.target === "side");
  const w = useWords();
  const preview = useListPreview();
  const { catalog } = useDatabases();
  // With The Burglar's Turn in the deck, the side deck's bar counts the loot deck against its size (src/catalog/loot.ts).
  const loot = useMemo(() => deckLootRule(deckCards), [deckCards]);
  const { everyByCode: byCode } = poolOf(catalog);
  const lootFound = loot ? lootCodes(loot, sideCards, byCode).length : 0;
  const sideCount = cardCopies(sideCards);
  const [listOpen, setListOpen] = useState(false);
  const palette = usePalette();
  const { size, height: windowHeight, short } = useSizeClass();
  const scale = useUiScale();
  // Tall enough for the pool's search and filter rows and a few cards over the list; a shorter window shows one or the other.
  const split = windowHeight >= SPLIT_MIN_HEIGHT;
  const toolbar = adding && short;
  const done = () => onDone?.();
  const backButton = <IconButton chevron testID="pool-back" label={w.a11yBackTo({ name: name.trim() || w.dkNewDeck })} onPress={done} />;
  const listButton = <DeckListButton testID="pool-deck-list-toggle" open={listOpen} onPress={() => setListOpen((open) => !open)} />;
  const doneButton = <SecondaryButton testID="pool-done" label={w.doneButton} onPress={done} />;
  const showDeck = <SecondaryButton testID="pool-deck-list-toggle" label={listOpen ? w.dkHideDeck : w.dkShowDeck} onPress={() => setListOpen((open) => !open)} />;
  const doneAdding = <PrimaryButton testID="pool-done" label={w.doneButton} onPress={done} />;
  return (
    <Screen scene="calm">
      <View className="min-h-0 flex-1" style={toolbar ? { paddingTop: 8 * scale } : undefined}>
        {toolbar ? null : header}
        {/* On a short window the open list takes the pool's place (the pool stays mounted, its search and filters kept); else it
            shares the height with the pool. */}
        <View className="min-h-0 flex-1" style={adding && listOpen && !split ? { display: "none" } : undefined}>
          <CardPoolBody
            adding={adding}
            startType={startType}
            startPack={startPack}
            onPreview={preview.open}
            short={toolbar}
            pileLead={toolbar ? backButton : null}
            pileEnd={
              toolbar ? (
                <>
                  {listButton}
                  {doneButton}
                </>
              ) : null
            }
          />
        </View>
        {adding && listOpen ? (
          <View testID="pool-deck-list" className={split ? undefined : "min-h-0 flex-1"} style={{ height: split ? Math.round(windowHeight * DECK_LIST_SHARE) : undefined, borderTopWidth: toolbar ? 0 : 1, borderTopColor: palette.hairline }}>
            {/* The toolbar's ends stay over the list, so the deck's button closes it where it opened it. */}
            {toolbar ? (
              <View className="flex-row items-center gap-2">
                {backButton}
                <Text accessibilityRole="header" className="min-w-0 flex-1 font-display text-title text-bone" numberOfLines={1}>
                  {name.trim() || w.dkNewDeck}
                </Text>
                {listButton}
                {doneButton}
              </View>
            ) : null}
            <DeckCardList onPreview={preview.open} padding={16 * scale} top={8 * scale} />
          </View>
        ) : null}
        <ToastView />
        {adding && !toolbar ? (
          <ActionBar align="fill" testID="pool-deck-bar">
            {/* On a phone the two buttons stand beside the count where its words are whole there, else on a row of their own under it: the
                count takes the room left on a shared row, and each line spreads over a row of its own. Outside compact the count has a width. */}
            <View className={size === "compact" ? "flex-row flex-wrap items-center gap-x-3.5 gap-y-2.5" : "flex-row items-center gap-3.5"}>
              <View style={size === "compact" ? { flexGrow: 1000 } : { width: 220 * scale }}>
                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-label text-muted">{side ? w.dkSideDeck : w.plPileDeck}</Text>
                  <Text testID="pool-deck-count" className="text-label text-bone" numberOfLines={1}>
                    {side ? sideDeckLine(sideCount, loot ? { found: lootFound, size: loot.size } : null, w) : deckCountLine({ heroes, cards: deckCards }, byCode, minimum, w)}
                  </Text>
                </View>
                {side && !loot ? null : (
                  <View className="mt-1.5">
                    <ProgressBar value={side ? lootFound : deckCardCount(deckCards, byCode)} max={side && loot ? loot.size : Math.max(minimum, 1)} />
                  </View>
                )}
              </View>
              {size === "compact" ? (
                <View className="grow flex-row gap-3.5">
                  <View className="grow">{showDeck}</View>
                  <View className="grow">{doneAdding}</View>
                </View>
              ) : (
                <>
                  {showDeck}
                  {doneAdding}
                </>
              )}
            </View>
          </ActionBar>
        ) : null}
      </View>
      {preview.overlay}
    </Screen>
  );
}
