// Web and desktop only: the moment the first-game Stops question may open (play/chrome/web/stops-ask.tsx). It lives here, not in
// play/phases/stops.ts, so the phone bundle does not hold it.
import type { ScenarioState } from "../../../rules/engine/reduce.ts";
import { windowPoint } from "../../phases/rail.ts";

/**
 * An ordinary step action window with nothing open inside it: no Response, choice or Hide, Fortitude or escape test, no planning and no end of the game. The first-game
 * question about Stops waits for such a moment, so it never opens over a decision.
 */
export function plainMoment(game: ScenarioState): boolean {
  if (game.lost || game.stageCleared || game.mode === "planning" || game.stack.length > 0) return false;
  return (game.window == null || game.window.kind === "frameAction") && windowPoint(game) != null;
}
