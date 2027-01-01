// Putting a progression away (docs/design-system.md, Progression): Archive and Restore from the hub's More menu and the Release order menu, and Delete from Release order and History.
import type { Progression } from "../../campaign/progression/row";
import type { Words } from "../../ui/words";
import { progressionStore } from "../data/progression-store";
import { deckListsStore } from "../deck/deck-lists-store";
import { actWithUndo } from "../history/put-away";

// The hub reads its journeys again when the store changes, and History when it shows: neither needs telling.
const nothing = (): void => {};

/** Archives a progression, or restores an archived one, at once and with Undo in the toast. */
export function putAwayProgression({ id, name, archivedAt }: Pick<Progression, "id" | "name" | "archivedAt">, w: Words): void {
  const { archive, restore } = progressionStore.getState();
  if (archivedAt === undefined) actWithUndo(w.histToastArchived({ name }), () => archive(id), () => restore(id), nothing);
  else actWithUndo(w.histToastRestored({ name }), () => restore(id), () => archive(id, archivedAt), nothing);
}

/** Deletes a progression with its deck list. The decks stay, in no list, and so do the run records. */
export function deleteProgression({ id, deckList }: Pick<Progression, "id" | "deckList">): void {
  progressionStore.getState().remove(id);
  deckListsStore.getState().remove(deckList);
}
