// The Move to list sheet (docs/design-system.md, Decks), from Manage's Move to list under a deck: No list and each list as chips, with the
// deck's own on. A tap moves the deck there, closes the sheet and says where it went; a new list's name makes the list and moves the deck into it.
import { useWindowDimensions, ScrollView, View } from "react-native";

import { newId } from "../collection/collections";
import { useReduceMotion } from "../../ui/motion-run";
import { useWords } from "../../ui/words";
import { PaperSheet, PrimaryButton } from "../kit/chrome";
import { NameField } from "../kit/name-field";
import { SheetModal } from "../kit/sheet-modal";
import { showToast } from "../kit/toast";
import { filterSheetAnimation } from "../pool/filter";
import { PaperChip } from "../pool/sheet-parts";
import { listOfDeck } from "./deck-lists";
import { deckListsStore, useDeckLists } from "./deck-lists-store";

export function MoveToListSheet({ deck, onDismiss }: { deck: { id: string; name: string } | null; onDismiss: () => void }) {
  const w = useWords();
  const reduceMotion = useReduceMotion();
  const { height } = useWindowDimensions();
  const lists = useDeckLists();
  const current = deck ? (listOfDeck({ lists, open: null }, deck.id)?.id ?? null) : null;
  function move(list: string | null, name: string | null): void {
    if (!deck) return;
    deckListsStore.getState().move(deck.id, list);
    onDismiss();
    showToast(name ? w.dlsMoved({ deck: deck.name, list: name }) : w.dlsInNoList({ deck: deck.name }));
  }
  function add(name: string): void {
    if (!deck) return;
    const id = newId("list");
    // Not opened: the deck list stays where the player was.
    deckListsStore.getState().add(id, name, null, false);
    move(id, name);
  }
  return (
    <SheetModal visible={deck != null} animationType={filterSheetAnimation(reduceMotion)} onRequestClose={onDismiss} scrimLabel={w.dlsMoveClose}>
      <PaperSheet title={deck ? w.dlsMoveName({ deck: deck.name }) : w.dlsMove}>
        <ScrollView style={{ maxHeight: height * 0.62 }} keyboardShouldPersistTaps="handled">
          <View className="flex-row flex-wrap" accessibilityRole="radiogroup" accessibilityLabel={w.dlsDeckList}>
            <PaperChip testID="move-to-list-none" label={w.dlsNoList} selected={current == null} onPress={() => move(null, null)} />
            {lists.map((list) => (
              <PaperChip key={list.id} testID={`move-to-list-${list.id}`} label={list.name} selected={current === list.id} onPress={() => move(list.id, list.name)} />
            ))}
          </View>
          <View className="mt-2">
            <NameField label={w.dlsNewList} start="" button={w.dlsAdd} testID="move-to-list-new" onName={add} />
          </View>
        </ScrollView>
        <View className="mt-4">
          <PrimaryButton testID="move-to-list-done" label={w.dlsDone} surface="paper" onPress={onDismiss} />
        </View>
      </PaperSheet>
    </SheetModal>
  );
}
