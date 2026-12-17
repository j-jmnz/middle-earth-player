// The table's Use for the card preview (preview-use.ts says what it offers and opens): kept out of preview-use.ts so its pure parts load in a
// test without the sound module.
import { useStore } from "zustand";

import type { ScenarioState } from "../../../rules/engine/reduce.ts";
import type { TableStore } from "../../store/store.ts";
import { playSound } from "../../../ui/sound/sound.ts";
import { actionSheetOf, offersUse, usableIds, type PreviewUse } from "./preview-use.ts";
import type { Sheet, SheetNames } from "../sheet-types.ts";

export type { PreviewUse };

/** The table's Use for the preview, from the open sheet, the store's watching and the hook's own open and pick (use-table-choice.ts). */
export function usePreviewUse(a: { store: TableStore; sheet: Sheet; game: ScenarioState; names: SheetNames; open: (next: Sheet) => void; pick: (cardId: string) => boolean }): PreviewUse {
  const { store, sheet, game, names, open, pick } = a;
  // Kept through a peek, never on a device that only watches (preview-use.ts).
  const watching = useStore(store, (state) => !offersUse(state));
  const onUse = (cardId: string) => {
    const opened = actionSheetOf(sheet, game, names, cardId);
    if (opened == null) {
      pick(cardId);
      return;
    }
    playSound("ui.pick");
    open(opened);
  };
  return { usable: usableIds(sheet, watching), onUse };
}
