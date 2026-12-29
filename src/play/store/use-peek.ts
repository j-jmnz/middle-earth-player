// The peek's hooks and actions (peek.ts, docs/design-system-table.md; phase 26). The seat peeked at is the table store's `viewedSeat`;
// these read it for the screen, route a dial tap, and end the peek when the moment moves on. Nothing here sends an intent or changes
// who acts: the dock, the picks and the sheets stay the acting seat's.
import { useCallback, useEffect, useMemo } from "react";
import { useStore } from "zustand";

import { askedSeat, dialTap, peekSeat, peekWords, type PeekWords } from "./peek.ts";
import { cancelScrub, scrubOpen } from "../canvas/scrub-open.ts";
import { actingSeat, shownSeat } from "./selectors.ts";
import type { TableStore } from "./store.ts";

/**
 * Peeks at `seat`, or goes back to the acting seat with null. A hand scrub that is open when the shown seat changes is cancelled
 * first: its spread reads the shown seat's hand slots, so it must not be left spread over another seat's hand.
 */
export function peekTo(store: TableStore, seat: number | null): void {
  const { game, viewedSeat, mySeat } = store.getState();
  if (shownSeat(game, peekSeat(game, seat, mySeat), mySeat) !== shownSeat(game, viewedSeat, mySeat) && scrubOpen()) cancelScrub();
  store.getState().peek(seat);
}

export type PeekView = {
  // The seat peeked at, or null while the table shows the acting seat.
  viewed: number | null;
  // The seat the table draws, and the seat it goes back to: the acting one, or the player's own at an online table.
  shown: number;
  acting: number;
  // The seat the engine is asking, at every table; null when the game is over (askedSeat).
  asked: number | null;
  // The banner over the canvas and its way back, or null.
  words: PeekWords | null;
  // A tap on a seat's dial: peeks (true) when that seat is not the one shown; false leaves it to open the threat panel.
  tap: (seat: number) => boolean;
  back: () => void;
};

export function usePeek(store: TableStore): PeekView {
  // Each value is read on its own and is a number, a string or null, so a state that changes none of them does not render the caller.
  // At an online table the seat that stands where the acting seat does is the player's own (`mySeat`).
  const viewed = useStore(store, (state) => peekSeat(state.game, state.viewedSeat, state.mySeat));
  const acting = useStore(store, (state) => state.mySeat ?? actingSeat(state.game));
  const asked = useStore(store, (state) => askedSeat(state.game));
  const text = useStore(store, (state) => peekWords(state.game, state.viewedSeat, state.mySeat, state.seatNames, state.openHands, state.spectating)?.text ?? null);
  const backText = useStore(store, (state) => peekWords(state.game, state.viewedSeat, state.mySeat, state.seatNames, state.openHands, state.spectating)?.back ?? null);
  const words = useMemo((): PeekWords | null => (text != null && backText != null ? { text, back: backText } : null), [text, backText]);
  const tap = useCallback(
    (seat: number): boolean => {
      const now = store.getState();
      const action = dialTap(now.game, now.viewedSeat, seat, now.mySeat);
      if (action.kind === "panel") return false;
      peekTo(store, action.seat);
      return true;
    },
    [store],
  );
  const back = useCallback(() => peekTo(store, null), [store]);
  return { viewed, shown: viewed ?? acting, acting, asked, words, tap, back };
}

/**
 * Whether the table is peeking, for the tap that routes a card to its preview. In local play a new sheet key (a sheet the player opened from the
 * table, or the moment's own) ends the peek; so does every new state, which the store does itself (store.ts, `viewedSeat`). An online table keeps the look until the player
 * goes back (peek.ts, keptPeek).
 */
export function usePeeking(store: TableStore, sheetKey: string): boolean {
  useEffect(() => {
    const now = store.getState();
    if (!now.spectating && now.mySeat == null) peekTo(store, null);
  }, [store, sheetKey]);
  // A table that waits for the other player answers nothing either: a tap on a card only previews it.
  return useStore(store, (state) => state.viewedSeat != null || state.watching);
}
