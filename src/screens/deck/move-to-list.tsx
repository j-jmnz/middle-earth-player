// The Move to list sheet (docs/design-system.md, Decks), from Manage's Move to list under a deck: No list and each list as chips, with the
// deck's own on. A tap moves the deck there, closes the sheet and says where it went; a new list's name makes the list and moves the deck into it.
import { useWindowDimensions, ScrollView, View } from "react-native";

import { newId } from "../../catalog/collections";
import { useReduceMotion } from "../../ui/motion-run";
import { PaperSheet, PrimaryButton } from "../kit/chrome";
import { NameField } from "../kit/name-field";
import { SheetModal } from "../kit/sheet-modal";
import { showToast } from "../kit/toast";
import { filterSheetAnimation } from "../pool/filter";
import { PaperChip } from "../pool/sheet-parts";
import { deckListsStore, useDeckLists } from "./deck-lists-store";

export function MoveToListSheet({ deck, onDismiss }: { deck: { id: string; name: string } | null; onDismiss: () => void }) {
  const reduceMotion = useReduceMotion();
  const { height } = useWindowDimensions();
  const lists = useDeckLists();
  const current = deck ? (lists.find((list) => list.decks.includes(deck.id))?.id ?? null) : null;
  function move(list: string | null, name: string | null): void {
    if (!deck) return;
    deckListsStore.getState().move(deck.id, list);
    onDismiss();
    showToast(name ? `Moved ${deck.name} to ${name}` : `${deck.name} is in no list`);
  }
  function add(name: string): void {
    if (!deck) return;
    const id = newId("list");
    const store = deckListsStore.getState();
    // A new list opens itself (addDeckList); the deck list stays where the player was.
    const open = store.open;
    store.add(id, name, null);
    store.setOpen(open);
    move(id, name);
  }
  return (
    <SheetModal visible={deck != null} animationType={filterSheetAnimation(reduceMotion)} onRequestClose={onDismiss} scrimLabel="Close">
      <PaperSheet title={deck ? `Move ${deck.name}` : "Move"}>
        <ScrollView style={{ maxHeight: height * 0.62 }} keyboardShouldPersistTaps="handled">
          <View className="flex-row flex-wrap" accessibilityRole="radiogroup" accessibilityLabel="Deck list">
            <PaperChip testID="move-to-list-none" label="No list" selected={current == null} onPress={() => move(null, null)} />
            {lists.map((list) => (
              <PaperChip key={list.id} testID={`move-to-list-${list.id}`} label={list.name} selected={current === list.id} onPress={() => move(list.id, list.name)} />
            ))}
          </View>
          <View className="mt-2">
            <NameField label="New list" start="" button="Add" testID="move-to-list-new" onName={add} />
          </View>
        </ScrollView>
        <View className="mt-4">
          <PrimaryButton testID="move-to-list-done" label="Done" surface="paper" onPress={onDismiss} />
        </View>
      </PaperSheet>
    </SheetModal>
  );
}
