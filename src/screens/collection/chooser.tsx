// The collection the Collection screen shows and the pool reads (docs/design-system.md, Collection): its name with Change, which opens the
// Collections sheet. The sheet picks the active collection, renames it, makes a new one (with everything or nothing owned) and deletes
// one after a second tap while there is another. Every change saves at once.
import { useState } from "react";
import { useStore } from "zustand";
import { ScrollView, useWindowDimensions, View } from "react-native";

import { newId } from "./collections";
import { useReduceMotion } from "../../ui/motion-run";
import { useWords } from "../../ui/words";
import { sunkSurface } from "../../ui/surfaces";
import { Text } from "../../ui/text";
import { useTableTokens } from "../../ui/use-table-tokens";
import { PaperSheet, PrimaryButton, TextButton } from "../kit/chrome";
import { NameField } from "../kit/name-field";
import { SheetModal } from "../kit/sheet-modal";
import { showToast } from "../kit/toast";
import { filterSheetAnimation } from "../pool/filter";
import { PaperChip } from "../pool/sheet-parts";
import { deckListsStore, useDeckLists } from "../deck/deck-lists-store";
import { collectionStore, useActiveCollection, useCollections } from "./store";

type Start = "everything" | "nothing";

function CollectionsSheet({ open, every, onDismiss }: { open: boolean; every: readonly string[]; onDismiss: () => void }) {
  const w = useWords();
  const reduceMotion = useReduceMotion();
  const { height } = useWindowDimensions();
  const collections = useCollections();
  const active = useActiveCollection();
  const [start, setStart] = useState<Start>("nothing");
  const [deleting, setDeleting] = useState(false);
  // The deck lists that take their cards from the active collection: a delete names them, and they go back to the active one.
  const readers = useDeckLists().filter((list) => list.collection === active.id);
  // The progressions' computed collections: listed, never picked or changed (docs/brief.md, Progression).
  const computed = useStore(collectionStore, (state) => state.computed);
  function add(name: string): void {
    collectionStore.getState().add(newId("collection"), name, start === "nothing" ? every : []);
    setDeleting(false);
    showToast(w.ccMade({ name }));
  }
  function remove(): void {
    if (!deleting) {
      setDeleting(true);
      return;
    }
    deckListsStore.getState().forgetCollection(active.id);
    collectionStore.getState().remove(active.id);
    setDeleting(false);
    showToast(w.ccDeleted({ name: active.name }));
  }
  function close(): void {
    setDeleting(false);
    onDismiss();
  }
  return (
    <SheetModal visible={open} animationType={filterSheetAnimation(reduceMotion)} onRequestClose={close} scrimLabel={w.ccClose}>
      <PaperSheet title={w.ccTitle}>
        <ScrollView style={{ maxHeight: height * 0.62 }} keyboardShouldPersistTaps="handled">
          <Text className="mb-3 text-body text-inkMuted">{w.ccIntro}</Text>
          <Text className="mb-2 text-label text-inkLabel">{w.ccActive}</Text>
          <View className="flex-row flex-wrap" accessibilityRole="radiogroup" accessibilityLabel={w.ccActive}>
            {collections.map((item) => (
              <PaperChip
                key={item.id}
                testID={`collection-pick-${item.id}`}
                label={item.name}
                selected={item.id === active.id}
                onPress={() => {
                  collectionStore.getState().choose(item.id);
                  setDeleting(false);
                }}
              />
            ))}
          </View>
          {computed.length > 0 ? (
            <View testID="collection-progressions">
              <Text className="mb-1 mt-3 text-label text-inkLabel">{w.progCollectionsHead}</Text>
              {computed.map((item) => (
                <View key={item.id} testID={`collection-locked-${item.id}`} accessible accessibilityLabel={w.progLockedLabel({ name: item.name })} className="mb-1">
                  <Text className="text-body text-ink" numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text className="text-label text-inkMuted">{w.progFollows}</Text>
                </View>
              ))}
            </View>
          ) : null}
          {/* Keyed on the collection, so the field opens on the name of the one just picked. */}
          <View className="mt-2">
            <NameField key={active.id} label={w.ccNameOf({ name: active.name })} start={active.name} button={w.ccRename} testID="collection-rename" onName={(name) => collectionStore.getState().rename(active.id, name)} />
          </View>
          {collections.length > 1 ? (
            <View className="mb-2">
              {deleting && readers.length > 0 ? (
                <Text testID="collection-delete-lists" className="text-body text-inkMuted">
                  {w.ccReadersMove({ names: readers.map((list) => list.name).join(", "), one: readers.length === 1 })}
                </Text>
              ) : null}
              <View className="-mx-3 flex-row">
              <TextButton
                testID="collection-delete"
                label={deleting ? w.ccDeleteForGood : w.ccDelete({ name: active.name })}
                tone="danger"
                accessibilityLabel={deleting ? w.ccDeleteNameForGood({ name: active.name }) : w.ccDelete({ name: active.name })}
                onPress={remove}
              />
              </View>
            </View>
          ) : null}
          <Text className="mb-2 mt-2 text-label text-inkLabel">{w.ccStartsWith}</Text>
          <View className="flex-row flex-wrap" accessibilityRole="radiogroup" accessibilityLabel={w.ccStartsWith}>
            <PaperChip testID="collection-start-nothing" label={w.ccNothingOwned} selected={start === "nothing"} onPress={() => setStart("nothing")} />
            <PaperChip testID="collection-start-everything" label={w.ccEverythingOwned} selected={start === "everything"} onPress={() => setStart("everything")} />
          </View>
          <NameField label={w.ccNew} start="" button={w.ccAdd} testID="collection-new" onName={add} />
        </ScrollView>
        <View className="mt-4">
          <PrimaryButton testID="collections-done" label={w.ccDone} surface="paper" onPress={close} />
        </View>
      </PaperSheet>
    </SheetModal>
  );
}

/** `every`: the official pack codes the screen lists, which a new collection with nothing owned switches off. */
export function CollectionChooser({ every }: { every: readonly string[] }) {
  const w = useWords();
  const t = useTableTokens();
  const active = useActiveCollection();
  const collections = useCollections();
  const place = collections.findIndex((item) => item.id === active.id) + 1;
  const [open, setOpen] = useState(false);
  return (
    <View className="mt-3 min-h-touch flex-row items-center rounded-control pl-4" style={sunkSurface(t)}>
      <View className="min-w-0 flex-1 py-2">
        <Text className="text-label text-muted">{collections.length > 1 ? w.ccPlace({ place, of: collections.length }) : w.ccCollection}</Text>
        <Text testID="collection-name" className="text-body font-semibold text-bone" numberOfLines={1}>
          {active.name}
        </Text>
      </View>
      <TextButton testID="collection-change" label={w.ccChange} tone="accent" accessibilityLabel={w.ccChangeLabel({ name: active.name })} onPress={() => setOpen(true)} />
      <CollectionsSheet open={open} every={every} onDismiss={() => setOpen(false)} />
    </View>
  );
}
