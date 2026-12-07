import { fanMadeShown } from "../data/fan-made";
import { useDatabases } from "../data/databases";
import { poolOf, type PoolData } from "./cache";

/** Whether the screens offer fan-made cards: the pool holds a deck-legal one and the app offers fan-made content (fanMadeShown). The Source filter, the Collection's control and the Decks chips follow it. */
export function fanMadeOffered(pool: PoolData): boolean {
  return fanMadeShown() && pool.fanMade.rows.length > 0;
}

/** `fanMadeOffered` for the catalog this screen reads. */
export function useFanMadeOffered(): boolean {
  const { catalog } = useDatabases();
  return fanMadeOffered(poolOf(catalog));
}
