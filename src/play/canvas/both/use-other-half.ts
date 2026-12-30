// The cards and piles of the player the canvas does not already read (the one who is not asked; the asked one for the moment a peek takes to end), for their half of the table (docs/design-system-table.md, Both players).
import { useMemo } from "react";
import { useStore } from "zustand";

import type { HalfViews } from "../../layout/halves.ts";
import { seenTop } from "../../store/seen-top.ts";
import { shownSeat } from "../../store/selectors.ts";
import { bothSeats } from "../../choice/other/seats.ts";
import type { TableCanvasProps } from "../table-canvas-types.ts";
import { useViews } from "../table-canvas-views.ts";

export function useOtherHalf(store: TableCanvasProps["store"], facts: TableCanvasProps["facts"]): HalfViews {
  const seat = useStore(store, (state) => {
    const [first, second] = bothSeats(state.game, state) ?? [0, 1];
    return shownSeat(state.game, state.viewedSeat) === first ? second : first;
  });
  const { views, piles } = useViews(store, seat, facts);
  // Their deck's top card lies face up on the pile as it does on their own table; nobody plays it from there while the other player is asked.
  const deckShown = useStore(store, (state) => {
    const top = seenTop(state, "deck", seat) != null ? state.game.seats[seat]?.deck[0] : undefined;
    return top ? (state.game.cards[top] ?? null) : null;
  });
  return useMemo(() => ({ seat, views, piles, deckTop: null, deckShown }), [seat, views, piles, deckShown]);
}
