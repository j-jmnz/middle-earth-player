import { fanMadeShown } from "../data/fan-made";
import { useDatabases } from "../data/databases";
import { poolOf } from "./cache";

/** Whether the screens offer fan-made cards: the catalog holds a deck-legal one and the app offers fan-made content (fanMadeShown). */
export function useFanMadeOffered(): boolean {
  const { catalog } = useDatabases();
  return fanMadeShown() && poolOf(catalog).fanMade.rows.length > 0;
}
