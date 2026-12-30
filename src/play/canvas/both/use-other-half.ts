// The cards and piles of the player who is not asked, for their half of the table (docs/design-system-table.md, Both players).
import { useMemo } from "react";
import { useStore } from "zustand";

import type { HalfViews } from "../../layout/halves.ts";
import { seenTop } from "../../store/seen-top.ts";
import { actingSeat } from "../../store/selectors.ts";
import { bothSeats } from "../../choice/other/seats.ts";
import type { TableCanvasProps } from "../table-canvas-types.ts";
import { useViews } from "../table-canvas-views.ts";

export function useOtherHalf(store: TableCanvasProps["store"], facts: TableCanvasProps["facts"]): HalfViews {
  const seat = useStore(store, (state) => {
    const [first, second] = bothSeats(state.game, state) ?? [0, 1];
    return actingSeat(state.game) === first ? second : first;
  });
  const { views, piles } = useViews(store, seat, facts);
  // Their deck's top card lies face up on the pile as it does on their own table; nobody plays it from there while the other player is asked.
  const deckShown = useStore(store, (state) => {
    const top = seenTop(state, "deck", seat) != null ? state.game.seats[seat]?.deck[0] : undefined;
    return top ? (state.game.cards[top] ?? null) : null;
  });
  return useMemo(() => ({ seat, views, piles, deckTop: null, deckShown }), [seat, views, piles, deckShown]);
}
