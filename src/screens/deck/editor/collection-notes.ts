// What the deck editor says of the deck's cards against its collection (docs/brief.md, Deckbuilding): the cards not owned, or for a
// progression's list the ones from a later pack. One job: read them for the open draft.
import { useShownName } from "../../../play/cards/spanish/card-names";
import { useRouter } from "expo-router";
import { useMemo } from "react";
import { useStore } from "zustand";

import { unownedCodes, unownedFanMade } from "../../../catalog/collection";
import { isProgressionCollection } from "../../../campaign/progression/pool";
import { useWords } from "../../../ui/words";
import { collectionPacks } from "../../collection/sets";
import { collectionStore, useCollections, useFanMadePacksOn, useNotOwned } from "../../collection/store";
import { laterPackNote, notOwnedNote } from "../../collection/view";
import { useDatabases } from "../../data/databases";
import { showToast } from "../../kit/toast";
import { poolOf } from "../../pool/cache";
import { useDeckCollection } from "../deck-lists-store";
import type { DeckFace } from "../status";

/** `codeKey` is the draft's codes joined with NUL (draft-cards.ts). The notes are words only: the deck stays ready and keeps every card. */
export function useCollectionNotes(draftId: string, codeKey: string, faces: ReadonlyMap<string, DeckFace>) {
  const router = useRouter();
  const w = useWords();
  const { catalog } = useDatabases();
  // Read against the deck's collection: its list's, or the active one.
  const collection = useDeckCollection(draftId);
  // Its name, for the Not owned note, while the player keeps more than one collection.
  const collections = useCollections();
  const collectionName = collections.length > 1 ? (collections.find((item) => item.id === collection)?.name ?? null) : null;
  const notOwnedList = useNotOwned(collection);
  const fanOnList = useFanMadePacksOn(collection);
  const unowned = useMemo(() => {
    const pool = poolOf(catalog);
    const codes = codeKey.length === 0 ? [] : codeKey.split("\0");
    const official = unownedCodes(codes.flatMap((code) => pool.byCode.get(code) ?? []), collectionPacks(), new Set(notOwnedList));
    // A fan-made card of a set that is off in the Collection is not owned.
    const fanMade = codes.flatMap((code) => pool.fanMade.byCode.get(code) ?? []);
    return fanMade.length === 0 ? official : new Set([...official, ...unownedFanMade(fanMade, new Set(fanOnList))]);
  }, [catalog, codeKey, notOwnedList, fanOnList]);
  // A deck of a progression's list reads the pool of its step: a card outside it is "Later pack", named in a note that offers Remove them (docs/design-system.md, Deck builder).
  const limited = isProgressionCollection(collection);
  // How far the progression's cards go, from the computed collection the list reads.
  const through = useStore(collectionStore, (state) => (limited ? (state.computed.find((item) => item.id === collection)?.through ?? null) : null));
  const outside = useMemo(() => (codeKey.length === 0 ? [] : codeKey.split("\0").filter((code) => unowned.has(code))), [codeKey, unowned]);
  const shown = useShownName();
  const outsideNames = useMemo(() => outside.map((code) => shown(code, faces.get(code)?.name ?? code)), [outside, faces, shown]);
  const notOwnedWords = useMemo(() => (limited ? null : notOwnedNote(outsideNames, collectionName, w)), [limited, outsideNames, collectionName, w]);
  const laterWords = useMemo(() => (limited ? laterPackNote(outsideNames, w) : null), [limited, outsideNames, w]);
  // The Collection shows the collection this deck reads, made active, so a switch there changes what the editor marks.
  function editCollection(): void {
    if (collectionStore.getState().active !== collection) {
      collectionStore.getState().choose(collection);
      showToast(`${collectionName ?? "This deck's collection"} is now the active collection`);
    }
    router.push("/collection");
  }
  return { unowned, limited, through, outside, notOwnedWords, laterWords, editCollection };
}
