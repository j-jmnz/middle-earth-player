// The table's Use for the card preview (preview-use.ts says what it offers and opens): kept out of preview-use.ts so its pure parts load in a
// test without the sound module.
import type { ScenarioState } from "../../../rules/engine/reduce.ts";
import { playSound } from "../../../ui/sound/sound.ts";
import { actionSheetOf, usableIds, type PreviewUse } from "./preview-use.ts";
import type { Sheet, SheetNames } from "../sheet-types.ts";

export type { PreviewUse };

/** The table's Use for the preview, from the open sheet and the hook's own open and pick (use-table-choice.ts). */
export function usePreviewUse(a: { sheet: Sheet; watching: boolean; game: ScenarioState; names: SheetNames; open: (next: Sheet) => void; pick: (cardId: string) => boolean }): PreviewUse {
  const { sheet, watching, game, names, open, pick } = a;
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
