// Rules: rr.step-2-2, rr.step-2-3, rr.action-windows (data/rules/entries.json).
//
// The words of a planning window that is not the asked seat's own planning turn. Each player has a planning turn in player order
// (rr.step-2-3), and in it only the planning player plays allies and attachments (rr.step-2-2); the window stays open until every
// player passes in a row, so the others are asked too, for their actions only. Without these words that ask reads as a second
// "Play allies and attachments" window.
import type { ScenarioState } from "../../rules/core/state.ts";
import { nextPlanningSeat, planningTurn, seatAfterPass } from "../../rules/windows/pass.ts";

export type OffTurnWords = {
  title: string;
  lead: string;
  pass: string;
  passNote: string;
  armed: string;
  // The pass ends the planning phase: the dock draws it in gold (docs/design-system-table.md, Two taps).
  endsPhase: boolean;
};

/** The planner of the planning window the asked seat answers for its actions only, or null in its own turn, in a game of one seat, and
 * in any window but the planning window itself (a choice, a Response or a frame's window inside it keeps its own words). */
export function offTurnPlanner(game: ScenarioState): number | null {
  if (game.mode !== "planning" || game.window?.kind !== "pass" || game.seatCount < 2) return null;
  const turn = planningTurn(game);
  return game.activeSeat === turn ? null : turn;
}

/** The words for the asked seat when the planning turn is another player's, or null when it is not (offTurnPlanner). */
export function offTurnPlanning(game: ScenarioState): OffTurnWords | null {
  const turn = offTurnPlanner(game);
  if (turn == null) return null;
  const planner = `Player ${turn + 1}`;
  const title = `Actions in ${planner}'s planning turn`;
  // A planner eliminated in their own window plays nothing more (rr.step-2-3 still gives the next player theirs).
  const lead = game.seats[turn]?.eliminated
    ? `${planner} is out of the game. You can play events and use Actions.`
    : `${planner} has passed. Only ${planner} plays allies and attachments now; you can play events and use Actions.`;
  // What this pass leads to: another player is asked, the next planning turn opens, or the phase ends.
  const passed = game.passed.includes(game.activeSeat) ? game.passed : [...game.passed, game.activeSeat];
  if (seatAfterPass(game, passed) != null) return { title, lead, pass: "Pass", passNote: "The window closes once all players pass.", armed: "Tap again to pass", endsPhase: false };
  const next = nextPlanningSeat(game);
  if (next == null) return { title, lead, pass: "End planning", passNote: "Pass ends the planning phase.", armed: "Tap again: planning ends", endsPhase: true };
  const whose = next === game.activeSeat ? "your planning turn" : `Player ${next + 1}'s planning turn`;
  return { title, lead, pass: "Pass", passNote: `Pass starts ${whose}.`, armed: "Tap again to pass", endsPhase: false };
}
