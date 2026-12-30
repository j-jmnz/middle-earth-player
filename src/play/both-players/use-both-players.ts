// Whether the table shows both players of a two-handed game (docs/design-system-table.md, Both players): the player asked for it in the settings, the game has two hands of one player on one table, and the
// window holds two halves. Everywhere else the table shows one player, with the other's window beside their dial.
import { useEffect } from "react";
import { useStore } from "zustand";

import { closeOtherWindow } from "../chrome/other-player/window-store.ts";
import { bothSeats } from "../choice/other/seats.ts";
import type { TableStore } from "../store/store.ts";
import { peekTo } from "../store/use-peek.ts";
import { useBothPlayersSetting } from "../../ui/display-prefs.ts";
import { useReaderMode } from "../../ui/screen-reader.ts";
import { holdsHalves } from "../../ui/size-class.ts";

export function useBothPlayers(store: TableStore, window: { width: number; height: number }, s: number): boolean {
  const wanted = useBothPlayersSetting();
  // The list of the table's cards (a screen reader's) is one player's at a time.
  const reader = useReaderMode();
  const two = useStore(store, (state) => bothSeats(state.game, state) != null);
  const both = wanted && !reader && two && holdsHalves(window.width, window.height, s);
  // With both players on the table there is nobody to look over at: a peek and the other player's window that were open end.
  useEffect(() => {
    if (!both) return;
    peekTo(store, null);
    closeOtherWindow();
  }, [both, store]);
  return both;
}
