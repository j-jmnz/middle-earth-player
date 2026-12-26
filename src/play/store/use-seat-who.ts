// The names an online table gives each seat in a sheet's header ("You" for the player's own seat); undefined at a local table.
import { useStore } from "zustand";

import { BREE_SEAT_NAME } from "../words/seat.ts";
import type { TableStore } from "./store.ts";

export function useSeatWho(store: TableStore): ((seat: number) => string) | undefined {
  const seatNames = useStore(store, (state) => state.seatNames);
  const mySeat = useStore(store, (state) => state.mySeat);
  const spectating = useStore(store, (state) => state.spectating);
  const ally = useStore(store, (state) => state.game.ally);
  return seatNames.length === 0 ? undefined : (seat: number): string => {
    if (seat === ally) return BREE_SEAT_NAME;
    return seat === mySeat && !spectating ? "You" : (seatNames[seat] ?? `Player ${seat + 1}`);
  };
}
