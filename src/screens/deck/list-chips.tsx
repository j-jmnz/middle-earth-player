// The deck lists as a row of chips over the deck list's search (docs/design-system.md, Decks): All decks, then each list with how many
// decks it holds. The Decks tab starts the row with Lists, which opens the sheet that makes and changes them (lists-sheet.tsx); the briefing's
// picker shows the row only while the player has a list. A tap opens the list on both screens: it is saved, so each opens where the player was.
import { ScrollView, View } from "react-native";

import { ToggleChip } from "../kit/chrome";
import { useWords } from "../../ui/words";
import { deckListsStore, useDeckLists, useOpenDeckList } from "./deck-lists-store";

export function DeckListChips({ saved, onEdit, testIDPrefix, wrap }: { saved: ReadonlySet<string>; onEdit?: () => void; testIDPrefix: string; wrap?: boolean }) {
  const w = useWords();
  const lists = useDeckLists();
  const open = useOpenDeckList();
  if (lists.length === 0 && !onEdit) return null;
  const choose = (list: string | null) => deckListsStore.getState().setOpen(list);
  const chips = (
    <>
      {/* Lists leads the row, so it never scrolls out of reach behind a long list of lists. */}
      {onEdit ? <ToggleChip testID={`${testIDPrefix}-lists`} label={lists.length === 0 ? w.dlsChipNew : w.dlsChipLists} accessibilityLabel={lists.length === 0 ? w.dlsChipNewLabel : w.dlsChipListsLabel} onPress={onEdit} /> : null}
      <ToggleChip testID={`${testIDPrefix}-list-all`} label={w.dlsAllDecks} selected={open == null} onPress={() => choose(null)} />
      {lists.map((list) => {
        // The spoken name holds the chip's words (WCAG 2.5.3) and says what the number counts. A deck the list names that is gone (deleted, or on another device's save) is not counted.
        const count = list.decks.filter((deck) => saved.has(deck)).length;
        return <ToggleChip key={list.id} testID={`${testIDPrefix}-list-${list.id}`} label={`${list.name} · ${count}`} accessibilityLabel={`${list.name} · ${w.dlsDeckCount({ count })}`} selected={open === list.id} onPress={() => choose(list.id)} />;
      })}
    </>
  );
  // Wrapped onto more lines, so no chip is cut; else one row that scrolls sideways.
  if (wrap) {
    return (
      <View className="mt-2 flex-row flex-wrap gap-1.5" accessibilityRole="radiogroup" accessibilityLabel={w.dlsDeckList}>
        {chips}
      </View>
    );
  }
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" className="-mx-6 mt-2 grow-0" contentContainerClassName="gap-1.5 px-6" accessibilityRole="radiogroup" accessibilityLabel={w.dlsDeckList}>
      {chips}
    </ScrollView>
  );
}
