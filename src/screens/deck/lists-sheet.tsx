// The Deck lists sheet (docs/design-system.md, Decks), from the Decks tab's Lists chip: a new list's name, then each list with its name, the
// collection its decks read (shown while the player has more than one collection) and Delete, which asks a second tap. Every change saves at once.
import { useState } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";

import { newId } from "../collection/collections";
import { Text } from "../../ui/text";
import { withAlphaHex } from "../../ui/tokens";
import { usePalette } from "../kit/palette-hook";
import { useReduceMotion } from "../../ui/motion-run";
import { useWords } from "../../ui/words";
import { useCollections } from "../collection/store";
import { PaperSheet, PrimaryButton, TextButton } from "../kit/chrome";
import { NameField } from "../kit/name-field";
import { SheetModal } from "../kit/sheet-modal";
import { filterSheetAnimation } from "../pool/filter";
import { PaperChip } from "../pool/sheet-parts";
import { deckListsStore, useDeckLists } from "./deck-lists-store";
import { listControls, type DeckList } from "./deck-lists";

function ListEditor({ list, deleting, onDelete }: { list: DeckList; deleting: boolean; onDelete: () => void }) {
  const w = useWords();
  const palette = usePalette();
  const collections = useCollections();
  // A collection the list names that is gone reads as the active one (collectionOf), so its chip is on.
  const named = collections.some((item) => item.id === list.collection) ? list.collection : null;
  const controls = listControls(list);
  return (
    // A rule and the list's name over each list, so one list's Delete never sits against the next one's field.
    <View testID={`deck-list-${list.id}`} className="mb-2 pt-3" style={{ borderTopWidth: 1, borderTopColor: withAlphaHex(palette.inkLine, 0.4) }}>
      <Text accessibilityRole="header" className="mb-2 text-body font-semibold text-ink">
        {list.name}
      </Text>
      {controls.own ? (
        // A progression's list is the progression's own: it follows it, and the progression's menu renames and deletes it.
        <Text className="mb-2 text-label text-inkLabel" testID={`deck-list-follows-${list.id}`}>
          {w.progFollowsMenu}
        </Text>
      ) : null}
      {controls.rename ? <NameField label={w.dlsName} start={list.name} button={w.dlsRename} testID={`deck-list-name-${list.id}`} onName={(name) => deckListsStore.getState().rename(list.id, name)} /> : null}
      {controls.collection && collections.length > 1 ? (
        <View className="mb-1">
          <Text className="mb-2 text-label text-inkLabel">{w.dlsCardsFrom}</Text>
          <View className="flex-row flex-wrap" accessibilityRole="radiogroup" accessibilityLabel={w.dlsCollectionOf({ name: list.name })}>
            <PaperChip testID={`deck-list-${list.id}-collection-active`} label={w.ccActive} selected={named == null} onPress={() => deckListsStore.getState().setCollection(list.id, null)} />
            {collections.map((item) => (
              <PaperChip key={item.id} testID={`deck-list-${list.id}-collection-${item.id}`} label={item.name} selected={named === item.id} onPress={() => deckListsStore.getState().setCollection(list.id, item.id)} />
            ))}
          </View>
        </View>
      ) : null}
      {controls.remove ? (
        <View className="-mx-3 flex-row">
          <TextButton
            testID={`deck-list-delete-${list.id}`}
            label={deleting ? w.dlsDeleteForGood : w.dlsDeleteList}
            tone="danger"
            accessibilityLabel={deleting ? w.dlsDeleteNameForGood({ name: list.name }) : w.dlsDeleteName({ name: list.name })}
            onPress={onDelete}
          />
        </View>
      ) : null}
    </View>
  );
}

export function DeckListsSheet({ open, onDismiss }: { open: boolean; onDismiss: () => void }) {
  const w = useWords();
  const reduceMotion = useReduceMotion();
  const { height } = useWindowDimensions();
  const lists = useDeckLists();
  const collections = useCollections();
  // The list whose Delete waits on its second tap.
  const [deleting, setDeleting] = useState<string | null>(null);
  function remove(id: string): void {
    if (deleting !== id) {
      setDeleting(id);
      return;
    }
    deckListsStore.getState().remove(id);
    setDeleting(null);
  }
  function close(): void {
    setDeleting(null);
    onDismiss();
  }
  return (
    <SheetModal visible={open} animationType={filterSheetAnimation(reduceMotion)} onRequestClose={close} scrimLabel={w.dlsClose}>
      <PaperSheet title={w.dlsTitle}>
        <ScrollView style={{ maxHeight: height * 0.62 }} keyboardShouldPersistTaps="handled">
          <Text className="mb-3 text-body text-inkMuted">
            {collections.length > 1 ? w.dlsIntroMany : w.dlsIntroOne}
          </Text>
          <View className="mb-3">
            <NameField label={w.dlsNewList} start="" button={w.dlsAdd} testID="deck-list-new" onName={(name) => deckListsStore.getState().add(newId("list"), name, null)} />
          </View>
          {lists.map((list) => (
            <ListEditor key={list.id} list={list} deleting={deleting === list.id} onDelete={() => remove(list.id)} />
          ))}
        </ScrollView>
        <View className="mt-4">
          <PrimaryButton testID="deck-lists-done" label={w.dlsDone} surface="paper" onPress={close} />
        </View>
      </PaperSheet>
    </SheetModal>
  );
}
