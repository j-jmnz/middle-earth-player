// The deck lists as a row of chips over the deck list's search (docs/design-system.md, Decks): All decks (once there is a list), then each list with how many
// decks it holds. The Decks tab starts the row with Lists, which opens the sheet that makes and changes them (lists-sheet.tsx); the briefing's
// picker shows the row only while the player has a list. A tap opens the list on both screens: it is saved, so each opens where the player was.
import { ScrollView, View } from "react-native";
import { useStore } from "zustand";

import { useRouter } from "expo-router";

import { isProgressionCollection, progressionOfCollection } from "../../campaign/progression/pool";
import { reachWord } from "../progression/step-words";
import { Label, RingMark, TextButton, ToggleChip } from "../kit/chrome";
import { collectionStore } from "../collection/store";
import { useSizeClass } from "../../ui/use-size-class";
import { useWords } from "../../ui/words";
import { deckListsStore, useDeckLists, useOpenDeckList } from "./deck-lists-store";

export function DeckListChips({ saved, onEdit, testIDPrefix, wrap }: { saved: ReadonlySet<string>; onEdit?: () => void; testIDPrefix: string; wrap?: boolean }) {
  const w = useWords();
  const router = useRouter();
  const { size, small } = useSizeClass();
  const compact = size === "compact";
  const lists = useDeckLists();
  const open = useOpenDeckList();
  const computed = useStore(collectionStore, (state) => state.computed);
  // On a small phone the row waits for the first list: New list is in the head's More menu, so the decks start higher.
  if (lists.length === 0 && (!onEdit || small)) return null;
  const choose = (list: string | null) => deckListsStore.getState().setOpen(list);
  // A progression's deck list wears a mark, and while it is open a line says up to which step its cards go.
  const progressive = (collection: string | null): boolean => collection !== null && isProgressionCollection(collection);
  const openList = lists.find((list) => list.id === open);
  const through = openList && progressive(openList.collection) ? (computed.find((item) => item.id === openList.collection)?.through ?? null) : null;
  const chips = (
    <>
      {/* Lists leads the row, so it never scrolls out of reach behind a long list of lists. */}
      {onEdit ? <ToggleChip testID={`${testIDPrefix}-lists`} label={lists.length === 0 ? w.dlsChipNew : w.dlsChipLists} accessibilityLabel={lists.length === 0 ? w.dlsChipNewLabel : w.dlsChipListsLabel} onPress={onEdit} /> : null}
      {/* All decks is a choice only beside a list. */}
      {lists.length > 0 ? <ToggleChip testID={`${testIDPrefix}-list-all`} label={w.dlsAllDecks} selected={open == null} onPress={() => choose(null)} /> : null}
      {lists.map((list) => {
        // The spoken name holds the chip's words (WCAG 2.5.3) and says what the number counts. A deck the list names that is gone (deleted, or on another device's save) is not counted.
        const count = list.decks.filter((deck) => saved.has(deck)).length;
        const mark = progressive(list.collection);
        return (
          <ToggleChip
            key={list.id}
            testID={`${testIDPrefix}-list-${list.id}`}
            label={`${list.name} · ${count}`}
            accessibilityLabel={mark ? w.progListChipLabel({ name: list.name, count: w.dlsDeckCount({ count }) }) : `${list.name} · ${w.dlsDeckCount({ count })}`}
            selected={open === list.id}
            leading={mark ? <RingMark size={10} state="current" /> : undefined}
            onPress={() => choose(list.id)}
          />
        );
      })}
    </>
  );
  // Wrapped onto more lines, so no chip is cut; else one row that scrolls sideways.
  const row = wrap ? (
    <View className="mt-2 flex-row flex-wrap gap-1.5" accessibilityRole="radiogroup" accessibilityLabel={w.dlsDeckList}>
      {chips}
    </View>
  ) : (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" className="-mx-6 mt-2 grow-0" contentContainerClassName="gap-1.5 px-6" accessibilityRole="radiogroup" accessibilityLabel={w.dlsDeckList}>
      {chips}
    </ScrollView>
  );
  return (
    <View>
      {row}
      {/* Outside compact the way back stands beside the words, not at the far edge. */}
      {through && openList?.collection ? (
        <View className={compact ? "mt-1 flex-row flex-wrap items-center justify-between gap-x-3" : "mt-1 flex-row flex-wrap items-center gap-x-6"}>
          <Label tone="muted" testID={`${testIDPrefix}-only-up-to`}>
            {w.progOnlyUpTo({ step: reachWord(through, w) })}
          </Label>
          {/* The way back from the list to its progression. */}
          <View className="-mr-3">
            <TextButton small tone="accent" testID={`${testIDPrefix}-release-order`} label={w.progReleaseOrder} accessibilityLabel={w.progReleaseOrderLabel({ name: openList.name })} onPress={() => router.push({ pathname: "/progression/[progressionId]", params: { progressionId: progressionOfCollection(openList.collection ?? "") } })} />
          </View>
        </View>
      ) : null}
    </View>
  );
}
