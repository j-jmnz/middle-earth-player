// Whether the other player's window is open, whether it shows all their cards or only those a choice can use, and where it stands (docs/design-system-table.md, The other player's window).
// One table is open at a time, so this is one module store, as the bar's edge is (bar-edge.ts). It is UI-only and never saved: it closes when the table is left, and the place it was dragged to
// stays until the app is closed.
import { createStore } from "zustand/vanilla";

import { otherSeat } from "../../choice/other/seats.ts";
import type { TableStore } from "../../store/store.ts";
import { peekTo } from "../../store/use-peek.ts";
import type { Place } from "./window-plan.ts";

export type OtherWindowState = {
  open: boolean;
  // The moment (its sheet's key) whose cards alone the window shows: the one the gold icon opened it at. Null, or at any later moment, it shows all the cards, so an open window never drops one by itself.
  only: string | null;
  // Where the window was left, in screen points; null until it is first moved.
  place: Place | null;
};

const CLOSED = { open: false, only: null } as const;

export const otherWindow = createStore<OtherWindowState>(() => ({ ...CLOSED, place: null }));

export const closeOtherWindow = (): void => otherWindow.setState(CLOSED);
export const showAllCards = (): void => otherWindow.setState({ only: null });
export const placeOtherWindow = (place: Place): void => otherWindow.setState({ place });

/** A tap on the icon: opens the window, or closes it. `moment`: the open moment's key while it asks about cards of theirs (the icon is gold), so the window opens with those alone. While the table peeks at that player the window is not drawn, so the tap ends the peek and opens it. */
export function toggleOtherWindow(store: TableStore, moment: string | null): void {
  const peeking = store.getState().viewedSeat != null;
  if (peeking) peekTo(store, null);
  if (otherWindow.getState().open && !peeking) closeOtherWindow();
  else otherWindow.setState({ open: true, only: moment });
}

/** Whether the window is drawn now, for Back and Escape (back.ts): open, at a table with another player, and no peek over it. */
export function otherWindowShown(store: TableStore): boolean {
  const now = store.getState();
  return otherWindow.getState().open && now.viewedSeat == null && otherSeat(now.game, now) != null;
}
