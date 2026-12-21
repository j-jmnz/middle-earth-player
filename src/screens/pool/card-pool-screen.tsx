// The card pool on its own route (docs/design-system.md, Card pool; Deck builder): the Cards tab, or the pool the deck editor pushes on
// a phone. It wraps `CardPoolBody` (pool/card-pool.tsx) in a Screen with the screen's header, the toast and the long-press preview,
// and, while adding, the bar with the deck's count, Show deck and Done.
import { useMemo, useState, type ReactNode } from "react";
import { View } from "react-native";

import { ActionBar, PrimaryButton, ProgressBar, Screen, SecondaryButton } from "../kit/chrome";
import { useDeckDraft } from "../deck/draft";
import { deckMinimum, useCasualDecks } from "../deck/minimum";
import { DeckCardList } from "../deck/card-list";
import { cardCopies, deckCardCount, deckCountLine, deckLootRule } from "../deck/status";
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
import { useWords, type Words } from "../../ui/words";

// The bar's count of the side deck: "12 cards", or "9 of 14 loot" while the deck's contract builds a loot deck from it ("16 loot, 14
// kept" past the size: the player leaves the rest out at Setup).
function sideDeckLine(count: number, loot: { found: number; size: number } | null, w: Words): string {
  if (loot && loot.found > loot.size) return w.plLootKept({ found: loot.found, size: loot.size });
  if (loot) return w.plLootOf({ found: loot.found, size: loot.size });
  return w.cardsCount({ count });
}

// The share of the window's height the deck list takes under the pool while it is open.
const DECK_LIST_SHARE = 0.35;
// The least window height, in points, that splits the pool and the deck list (a 390 × 844 phone does; 375 × 667 does not).
const SPLIT_MIN_HEIGHT = 760;

// The pool on its own route: the Cards tab, or the pool the deck editor pushes on a phone. `header` is the screen's top: the tab's
// title, or the editor's NavBar naming the deck. Adding, a bar shows the deck's count against 50 (or the side deck's count) beside Show
// deck and Done, and every change is said in a toast with Undo. Show deck opens the deck's cards under the pool, or in its place on a
// short window, so the deck stays in view while the player adds.
export function CardPool({
  adding,
  header,
  startType = null,
  onDone,
}: {
  adding: boolean;
  header: ReactNode;
  startType?: string | null;
  onDone?: () => void;
}) {
  const heroes = useDeckDraft((current) => current.heroes);
  const deckCards = useDeckDraft((current) => current.cards);
  const sideCards = useDeckDraft((current) => current.side);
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
  const { height: windowHeight } = useSizeClass();
  const scale = useUiScale();
  // Tall enough for the pool's search and filter rows and a few cards over the list; a shorter window shows one or the other.
  const split = windowHeight >= SPLIT_MIN_HEIGHT;
  return (
    <Screen scene="calm">
      <View className="min-h-0 flex-1">
        {header}
        {/* On a short window the open list takes the pool's place (the pool stays mounted, its search and filters kept); else it
            shares the height with the pool. */}
        <View className="min-h-0 flex-1" style={adding && listOpen && !split ? { display: "none" } : undefined}>
          <CardPoolBody adding={adding} startType={startType} onPreview={preview.open} />
        </View>
        {adding && listOpen ? (
          <View testID="pool-deck-list" className={split ? undefined : "min-h-0 flex-1"} style={{ height: split ? Math.round(windowHeight * DECK_LIST_SHARE) : undefined, borderTopWidth: 1, borderTopColor: palette.hairline }}>
            <DeckCardList onPreview={preview.open} padding={16 * scale} top={8 * scale} />
          </View>
        ) : null}
        <ToastView />
        {adding ? (
          <ActionBar testID="pool-deck-bar">
            <View className="flex-row items-center gap-3.5">
              <View className="flex-1">
                <View className="flex-row items-center justify-between">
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
              <SecondaryButton testID="pool-deck-list-toggle" label={listOpen ? w.dkHideDeck : w.dkShowDeck} onPress={() => setListOpen((open) => !open)} />
              <PrimaryButton testID="pool-done" label={w.doneButton} onPress={() => onDone?.()} />
            </View>
          </ActionBar>
        ) : null}
      </View>
      {preview.overlay}
    </Screen>
  );
}
