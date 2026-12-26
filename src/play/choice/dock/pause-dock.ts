// Rules: none (a table setting). The dock's words and controls for the Pauses (docs/design-system-table.md, Pauses and Always use), split out of ../use-table-choice.ts:
// where the run to the next pause ends and the reason line's control. Pure, so a test reads it; the turn that takes a pause off or puts it back is turn-pause.ts.
import type { ScenarioState } from "../../../rules/engine/reduce.ts";
import { wordsNow, type Words } from "../../../ui/words/index.ts";
import { pauseWord } from "../../phases/pause-rows.ts";
import type { PauseReason } from "../../phases/pause-reason.ts";
import { windowPoint } from "../../phases/rail.ts";
import type { PauseOff } from "../../phases/pause-trail.ts";
import { stepChange } from "../../phases/stop-presets.ts";
import { nextSeatHere, nextStopPoint, nextStopTitle, windowKey, type StopSettings } from "../../phases/stops.ts";

import type { Dock, DockReason } from "../table-choice.ts";
import { BREE_SEAT_NAME, isAllySeat } from "../../words/seat.ts";

export type RunWords = {
  // The run button's few words for where it ends ("Shadow", "next Shadow"); null while Pauses are off, the game is at no window, or a plain Pass does the same.
  button: string | null;
  // The top bar's Next (pause-trail.ts): the same without "next", or the seat asked next at this pause ("Player 2").
  top: string | null;
  // The armed line's end, in full ("before the shadow card turns", "planning").
  end: string;
};

/**
 * Where a run from this window ends at the latest: the player's next stop, "next Shadow" when that is the same step of the next attack. With another seat still
 * to be asked at this pause (stops.ts, nextSeatHere) a run would end at that seat, as a plain Pass does: the dock offers no run there, and the top bar names the seat.
 */
export function runWords(game: ScenarioState, settings: StopSettings, titleOf: (point: string) => string | null, w: Words = wordsNow()): RunWords {
  const here = windowPoint(game)?.id ?? null;
  const end = nextStopTitle(game, settings, titleOf);
  if (!settings.stopsOn || here == null) return { button: null, top: null, end };
  const seat = nextSeatHere(game, settings);
  if (seat != null) return { button: null, top: isAllySeat(game, seat) ? BREE_SEAT_NAME : w.seatLabel({ player: seat + 1 }), end };
  const point = nextStopPoint(game, settings);
  const word = pauseWord(point, w);
  return { button: point === here ? w.pauseNext({ word }) : word, top: word, end };
}

/** The reason as the dock draws it: its control is a button that sends on one tap. */
export function reasonFor(reason: PauseReason | null, w: Words = wordsNow()): DockReason | null {
  if (!reason) return null;
  const button =
    reason.control === "off"
      ? { label: w.reasonTurnOff, action: { kind: "pauseOff" as const, point: reason.point }, arm: false, testID: "pause-off" }
      : { label: w.reasonPutBack, action: { kind: "pauseBack" as const, point: reason.point }, arm: false, testID: "pause-back" };
  return { mark: reason.mark, text: reason.text, button };
}

/** The dock with its reason line; the same dock when it has none. */
export function withReason(dock: Dock, reason: DockReason | null): Dock {
  return reason ? { ...dock, reason } : dock;
}

/**
 * What a turn of the reason line's control writes: the pause list without this window's point (`off`) or with it again, and what the top bar and the line hold
 * until the player's next answer (pause-trail.ts). Null when the setting is not as the control read it (Pauses off, or the pause already as asked): nothing is written.
 */
export function pauseTurn(game: ScenarioState, settings: Pick<StopSettings, "stopsOn" | "stops">, off: boolean, point: string, w: Words = wordsNow()): { settings: Pick<StopSettings, "stopsOn" | "stops">; off: PauseOff | null } | null {
  if (!settings.stopsOn || settings.stops.includes(point) !== off) return null;
  return { settings: stepChange(settings, point), off: off ? { window: windowKey(game), point, word: pauseWord(point, w) } : null };
}

/** The pause turned off from the dock, while the setting still has it off: a step the player turned on again in the Pauses panel is no longer said to be off. */
export function offNow(off: PauseOff | null, settings: Pick<StopSettings, "stopsOn" | "stops">): PauseOff | null {
  return off != null && settings.stopsOn && !settings.stops.includes(off.point) ? off : null;
}
