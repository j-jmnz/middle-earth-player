// What the table's Log reads with (play/chrome/log/log-reading.tsx): the names of its lines and the score, which the table view hands it.
import { useStore } from "zustand";

import type { SheetNames } from "../../play/choice/sheet-types";
import type { LogSource } from "../../play/chrome/log/log-reading";
import type { ScenarioState, TableStore } from "../../play/store/store";
import { searcherOf } from "../../play/store/log/search-words";
import { useLogNames } from "./use-log-names";
import { useScoring } from "./use-scoring";
import type { OpenedTable } from "./view";

/** `difficulty`: the game's, for the player's best win of it; null for a table that is watched. */
export function useLog(store: TableStore, session: OpenedTable, game: ScenarioState, names: SheetNames, nameOf: (code: string) => string, difficulty: string | null): LogSource {
  // Whose searched cards the Log may name (play/store/log/search-words.ts).
  const searcher = useStore(store, searcherOf);
  const lines = useLogNames(session, game, names, nameOf, searcher);
  // The extra seat of a game (ScenarioState.ally) is no player: a run counts the players (campaign/runs.ts).
  const scoring = useScoring(session, game.scenarioId, game.seatCount - (game.ally != null ? 1 : 0), difficulty);
  return { names: lines, scoring };
}
