// Rules: rr.action-windows, rr.step-2-2, rr.step-2-3 (data/rules/entries.json).
import { declineCancel } from "./cancel.ts";
import { declineResponses } from "./responses.ts";
import { flagged, livingSeats, perilLock, withMode, type ModeName, type ScenarioState } from "../core/state.ts";

// Seats that may act in the open window. Peril limits a frame's action window to the revealing seat.
export function actingSeats(state: ScenarioState): number[] {
  const living = livingSeats(state);
  const locked = perilLock(state);
  if (state.window?.kind === "frameAction" && locked != null) {
    return living.filter((seat) => seat === locked);
  }
  return living;
}

// The seat whose planning window is open: the first player's until the engine has moved it on.
export function planningTurn(state: ScenarioState): number {
  return state.planningSeat ?? livingSeats(state)[0] ?? state.firstPlayer;
}

/** The seat whose planning window opens once the current one closes (rr.step-2-3), or undefined when every player has had theirs. Player order
 * counts from the first player, and a seat eliminated in its own window still holds its place in it. */
export function nextPlanningSeat(state: ScenarioState): number | undefined {
  const place = (seat: number) => (seat - state.firstPlayer + state.seatCount) % state.seatCount;
  const turn = place(planningTurn(state));
  return livingSeats(state).find((seat) => place(seat) > turn);
}

export function openFrameActions(state: ScenarioState): ScenarioState {
  const seats = actingSeats({ ...state, window: { kind: "frameAction" } });
  const first = seats[0];
  if (first == null) return state;
  return { ...state, window: { kind: "frameAction" }, passed: [], activeSeat: first };
}

/** The seat asked next in the open window once the seats in `passed` have passed in a row: the first of the others in player order from the active seat, or undefined when every seat has passed. */
export function seatAfterPass(state: ScenarioState, passed: readonly number[]): number | undefined {
  const seats = actingSeats(state);
  const at = seats.indexOf(state.activeSeat);
  const ordered = at < 0 ? seats : [...seats.slice(at + 1), ...seats.slice(0, at + 1)];
  return ordered.find((seat) => !passed.includes(seat));
}

// An action window closes when every player has passed in a row (rr.action-windows): an action or a play resets the
// passes, so a seat that passed is asked again. Opportunities go round in player order from the seat that acted.
export function applyPass(state: ScenarioState): ScenarioState {
  if (state.window?.kind === "cancelOffer") return declineCancel(state);
  if (state.window?.kind === "response") return declineResponses(state);
  if (state.window?.kind === "look") return { ...state, window: null };
  const passed = state.passed.includes(state.activeSeat) ? state.passed : [...state.passed, state.activeSeat];
  const nextSeat = seatAfterPass(state, passed);
  if (nextSeat != null) return { ...state, passed, activeSeat: nextSeat };
  // A frame's action window closes in place. The frame continues, and the phase does not move.
  if (state.window?.kind === "frameAction") return { ...state, passed: [], window: null };
  // The planning window closes for this active player; the next player in player order takes theirs (rr.step-2-3).
  if (state.mode === "planning") {
    const following = nextPlanningSeat(state);
    if (following != null) return { ...state, planningSeat: following, passed: [], activeSeat: following };
  }
  return { ...withMode({ ...state, planningSeat: null }, skipQuestPhase(state, modeAfterPass(state.mode))), window: null };
}

// "Skip the quest phase this round" (10117:A:2): the planning phase is followed by the travel phase.
function skipQuestPhase(state: ScenarioState, mode: ModeName): ModeName {
  return mode === "questCommit" && flagged(state, "table", "skipQuestPhase") ? "travel" : mode;
}

export function modeAfterPass(mode: ModeName): ModeName {
  switch (mode) {
    case "beginRound":
      return "resourceGrant";
    case "resourceActions":
      return "planning";
    case "planning":
      return "questCommit";
    case "questCommit":
      return "staging";
    case "combatActions":
      return "enemyAttacks";
    case "endRound":
      return "beginRound";
    default:
      return mode;
  }
}
