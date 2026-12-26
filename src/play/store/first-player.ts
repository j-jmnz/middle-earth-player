// Rules: rr.first-player, rr.step-7-4 (data/rules/entries.json).
// Who holds the first player token, for the seat dials, the threat panel, the banner and the log. The engine moves the token without a step (at the end of the refresh phase, by a card, or when its holder is eliminated), so the table reads the move from the states
// before and after the intent and writes it on its own copy of one of the intent's steps, as it does for the control of Osgiliath locations (readouts/against-the-shadow/osgiliath-steps.ts). Nothing the engine returns, the save or the step log changes. Pure.
import type { EngineStep } from "../../rules/core/intents.ts";
import type { ScenarioState } from "../../rules/core/state.ts";

type Table = Pick<ScenarioState, "ally" | "seatCount" | "firstPlayer">;

/** The seat that wears the token, or null with one person at the table, who is always the first player: a solo game, and one beside the Bree-landers, whose seat never holds it (alep.bree-landers-player). */
export function tokenSeat(game: Table): number | null {
  return game.seatCount - (game.ally != null ? 1 : 0) > 1 ? game.firstPlayer : null;
}

/** The seat the token went to between two states, or null when it stayed or is not drawn. */
export function tokenMoved(before: Table, after: Table): number | null {
  return before.firstPlayer === after.firstPlayer ? null : tokenSeat(after);
}

/** "Player 2 is now the first player". The seat is a person's, never the Bree-landers'. */
export const nowFirstWords = (seat: number): string => `Player ${seat + 1} is now the first player`;

type FirstStep = EngineStep & { nowFirst?: number };

// The step the token's move is told after: the refresh phase's last threat raise, since the token passes right after it and the same intent can go on into the next round's resources; else the intent's last step.
const refreshed = (step: EngineStep): boolean => step.kind === "threat" && "rule" in step.cause && step.cause.rule === "rr.step-7-3";

/** The steps with one stamped with the seat that took the token. The same steps when it stayed. */
export function stampFirst(steps: readonly EngineStep[], before: Table, after: Table): readonly EngineStep[] {
  const seat = tokenMoved(before, after);
  if (seat == null || steps.length === 0) return steps;
  const raise = steps.findLastIndex(refreshed);
  const told = raise < 0 ? steps.length - 1 : raise;
  return steps.map((step, at): FirstStep => (at === told ? { ...step, nowFirst: seat } : step));
}

/** The seat a kept step says took the token: null when it was kept without one. */
export function nowFirstOf(step: EngineStep): number | null {
  return "nowFirst" in step && typeof step.nowFirst === "number" ? step.nowFirst : null;
}
