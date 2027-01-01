// The table's card preview of a hand card (preview-hand.ts says what it steps through; choice/preview/swipe-tap.ts what a swipe up does). Undefined for a card that
// is not in the drawn hand of the shown seat.
import { useMemo } from "react";
import { useStore } from "zustand";

import { useReaderMode, useScreenReader } from "../../../ui/screen-reader.ts";
import { useWords } from "../../../ui/words/index.ts";
import { listsResponses } from "../../choice/tray-logic.ts";
import { swipeTaps } from "../../choice/preview/swipe-tap.ts";
import type { SheetNames } from "../../choice/sheet-types.ts";
import type { TableChoice } from "../../choice/use-table-choice.ts";
import type { PreviewTarget } from "../../chrome/use-table-wiring.ts";
import type { ReduceContext, TableStore } from "../../store/store.ts";
import { drawnHand, type PreviewHand } from "./preview-hand.ts";
import { clampStep } from "../preview-swipe.ts";

type Args = { store: TableStore; ctx: ReduceContext; names: SheetNames; choice: TableChoice; preview: PreviewTarget | null; setPreview: (next: PreviewTarget) => void; hold: boolean };

export function usePreviewHand({ store, ctx, names, choice, preview, setPreview, hold }: Args): PreviewHand | undefined {
  const w = useWords();
  const game = useStore(store, (state) => state.game);
  const legal = useStore(store, (state) => state.legal);
  const peeking = useStore(store, (state) => state.viewedSeat != null || state.watching);
  // The ids as one string (card ids carry no commas), so the hand is read again only when it changes.
  const hand = useStore(store, (state) => (preview ? drawnHand(state).join() : ""));
  const ids = useMemo(() => (hand === "" ? [] : hand.split(",")), [hand]);
  const readerMode = useReaderMode();
  const reader = useScreenReader() || readerMode;
  const id = preview?.id;
  const at = id == null ? -1 : ids.indexOf(id);
  if (preview == null || id == null || at < 0) return undefined;
  const moment = { sheet: choice.sheet, choice: choice.choice, dock: choice.dock, table: { game, ctx, legal, names, w }, panelOpen: choice.panelOpen, responses: listsResponses(choice.sheet, game.window?.kind), reader, peeking };
  return {
    at,
    count: ids.length,
    onStep: (by) => {
      const next = ids[clampStep(at, ids.length, by)];
      if (next != null && next !== id) setPreview({ id: next, extra: [], key: preview.key ?? preview.id });
    },
    onPlay: !hold && swipeTaps(moment, id) ? () => choice.onTap(id) : null,
  };
}
