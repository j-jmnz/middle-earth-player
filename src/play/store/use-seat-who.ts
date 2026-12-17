// The names an online table gives each seat in a sheet's header ("You" for the player's own seat); undefined at a local table.
import { useStore } from "zustand";

import type { TableStore } from "./store.ts";

export function useSeatWho(store: TableStore): ((seat: number) => string) | undefined {
  const seatNames = useStore(store, (state) => state.seatNames);
  const mySeat = useStore(store, (state) => state.mySeat);
  const spectating = useStore(store, (state) => state.spectating);
  return seatNames.length === 0 ? undefined : (seat: number): string => (seat === mySeat && !spectating ? "You" : (seatNames[seat] ?? `Player ${seat + 1}`));
}
