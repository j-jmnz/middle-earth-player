// Rules: rr.step-2-2, rr.step-2-3, rr.action-windows (data/rules/entries.json).
//
// The words of a planning window that is not the asked seat's own planning turn. Each player has a planning turn in player order
// (rr.step-2-3), and in it only the planning player plays allies and attachments (rr.step-2-2); the window stays open until every
// player passes in a row, so the others are asked too, for their actions only. Without these words that ask reads as a second
// "Play allies and attachments" window.
import type { ScenarioState } from "../../rules/core/state.ts";
import { nextPlanningSeat, planningTurn, seatAfterPass } from "../../rules/windows/pass.ts";
import { wordsNow, type Words } from "../../ui/words/index.ts";
import { ALLY_NEXT_TURN, ALLY_PLANNING_LEAD, ALLY_PLANNING_TITLE, isAllySeat } from "../words/seat.ts";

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
export function offTurnPlanning(game: ScenarioState, w: Words = wordsNow()): OffTurnWords | null {
  const turn = offTurnPlanner(game);
  if (turn == null) return null;
  const planner = w.seatLabel({ player: turn + 1 });
  const ally = isAllySeat(game, turn);
  const title = ally ? ALLY_PLANNING_TITLE : w.chOffTurnTitle({ planner });
  // A planner eliminated in their own window plays nothing more (rr.step-2-3 still gives the next player theirs).
  const others = game.seats[turn]?.eliminated ? w.chOffTurnOut({ planner }) : w.chOffTurnLead({ planner });
  const lead = ally ? ALLY_PLANNING_LEAD : others;
  // What this pass leads to: another player is asked, the next planning turn opens, or the phase ends.
  const passed = game.passed.includes(game.activeSeat) ? game.passed : [...game.passed, game.activeSeat];
  const pass = { pass: w.dockPass, armed: w.dockPassArmed, endsPhase: false };
  if (seatAfterPass(game, passed) != null) return { title, lead, ...pass, passNote: w.chAllPass };
  const next = nextPlanningSeat(game);
  if (next == null) return { title, lead, pass: w.chEndPlanning, passNote: w.chPassEndsPlanning({ pass: w.dockPass }), armed: w.chPlanningEnds, endsPhase: true };
  const theirs = isAllySeat(game, next) ? ALLY_NEXT_TURN : w.chSeatPlanningTurn({ seat: w.seatLabel({ player: next + 1 }) });
  const whose = next === game.activeSeat && !isAllySeat(game, next) ? w.chYourPlanningTurn : theirs;
  return { title, lead, ...pass, passNote: w.chPassStarts({ pass: w.dockPass, turn: whose }) };
}
