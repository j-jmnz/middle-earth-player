// Rules: none (a table setting). The dock's words and controls for the Pauses (docs/design-system-table.md, Pauses and Always use), split out of ../use-table-choice.ts:
// where the run to the next pause ends and the reason line's control. Pure, so a test reads it; the turn that takes a pause off or puts it back is turn-pause.ts.
import type { ScenarioState } from "../../../rules/engine/reduce.ts";
import { pauseWord } from "../../phases/pause-rows.ts";
import type { PauseReason } from "../../phases/pause-reason.ts";
import { windowPoint } from "../../phases/rail.ts";
import { nextSeatHere, nextStopPoint, nextStopTitle, type StopSettings } from "../../phases/stops.ts";

import type { Dock, DockReason } from "../table-choice.ts";

export type RunWords = {
  // The run button's few words for where it ends ("Shadow", "next Shadow", "Player 2"); null while Pauses are off or the game is at no window.
  button: string | null;
  // The top bar's Next (pause-trail.ts): the same, without "next".
  top: string | null;
  // The armed line's end, in full ("before the shadow card turns", "planning", "Player 2").
  end: string;
};

/**
 * Where a run from this window ends at the latest. With another seat still to be asked at this pause, it ends at that seat (stops.ts, nextSeatHere), and the
 * words name the seat; else at the player's next stop, "next Shadow" when that is the same step of the next attack.
 */
export function runWords(game: ScenarioState, settings: StopSettings, titleOf: (point: string) => string | null): RunWords {
  const here = windowPoint(game)?.id ?? null;
  const end = nextStopTitle(game, settings, titleOf);
  if (!settings.stopsOn || here == null) return { button: null, top: null, end };
  const seat = nextSeatHere(game, settings);
  if (seat != null) return { button: `Player ${seat + 1}`, top: `Player ${seat + 1}`, end: `Player ${seat + 1}` };
  const point = nextStopPoint(game, settings);
  const word = pauseWord(point);
  return { button: point === here ? `next ${word}` : word, top: word, end };
}

/** The reason as the dock draws it: its control is a button that sends on one tap. */
export function reasonFor(reason: PauseReason | null): DockReason | null {
  if (!reason) return null;
  const button =
    reason.control === "off"
      ? { label: "Turn off", action: { kind: "pauseOff" as const, point: reason.point }, arm: false, testID: "pause-off" }
      : reason.control === "back"
        ? { label: "Put back", action: { kind: "pauseBack" as const, point: reason.point }, arm: false, testID: "pause-back" }
        : null;
  return { mark: reason.mark, text: reason.text, button };
}

/** The dock with its reason line; the same dock when it has none. */
export function withReason(dock: Dock, reason: DockReason | null): Dock {
  return reason ? { ...dock, reason } : dock;
}
