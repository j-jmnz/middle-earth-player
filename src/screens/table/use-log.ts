// What the table's Log reads with (play/chrome/log/log-reading.tsx): the names of its lines and the score, which the table view hands it.
import type { SheetNames } from "../../play/choice/sheet-types";
import type { LogSource } from "../../play/chrome/log/log-reading";
import type { ScenarioState } from "../../play/store/store";
import { useLogNames } from "./use-log-names";
import { useScoring } from "./use-scoring";
import type { OpenedTable } from "./view";

/** `difficulty`: the game's, for the player's best win of it; null for a table that is watched. */
export function useLog(session: OpenedTable, game: ScenarioState, names: SheetNames, nameOf: (code: string) => string, difficulty: string | null): LogSource {
  const lines = useLogNames(session, game, names, nameOf);
  // The extra seat of a game (ScenarioState.ally) is no player: a run counts the players (campaign/runs.ts).
  const scoring = useScoring(session, game.scenarioId, game.seatCount - (game.ally != null ? 1 : 0), difficulty);
  return { names: lines, scoring };
}
