// Rules: none (a table setting). Why the table asks at a step's action window while Pauses are on, in a few words for the dock's reason line
// (play/choice/dock/pause-reason-line.tsx; docs/design-system-table.md, Pauses and Always use): the window is one of the player's pauses (and the line turns it off),
// the player just turned its pause off (and the line puts it back), or it is not a pause and the table asks all the same (stops.ts: a card usable here, Undo, a setting changed here).
// Pure, so a test reads it. With Pauses off (Every step) every window asks and the line says nothing.
import type { LegalIntent, ScenarioState } from "../../rules/engine/reduce.ts";
import type { Sheet } from "../choice/sheet-types.ts";

import type { PauseOff } from "./pause-trail.ts";
import { windowPoint } from "./rail.ts";
import { passableWindow, usableIds, windowKey, type StopSettings } from "./stops.ts";

// `mark`: the Pauses panel's mark for the line, a pause or a step the table passes. `control`: what the line's one control does, if it has one.
export type PauseReason = { mark: "pause" | "pass"; text: string; control: "off" | "back" | null; point: string };

export const PAUSE_HERE = "You pause here";
export const PAUSE_OFF_HERE = "Pause off here";

export function pauseReason(a: { game: ScenarioState; sheet: Sheet; legal: readonly LegalIntent[]; settings: StopSettings; off: PauseOff | null; nameOf: (cardId: string) => string }): PauseReason | null {
  const { game, sheet, settings } = a;
  if (!settings.stopsOn || !passableWindow(game, sheet, a.legal)) return null;
  const point = windowPoint(game)?.id ?? null;
  if (point == null) return null;
  if (settings.stops.includes(point)) return { mark: "pause", text: PAUSE_HERE, control: "off", point };
  if (a.off != null && a.off.point === point && a.off.window === windowKey(game)) return { mark: "pass", text: PAUSE_OFF_HERE, control: "back", point };
  const usable = [...new Set(usableIds(sheet))];
  const [only] = usable;
  if (usable.length === 1 && only != null) return { mark: "pass", text: `Not a pause: ${a.nameOf(only)} can be used here`, control: null, point };
  if (usable.length > 1) return { mark: "pass", text: `Not a pause: ${usable.length} cards can be used here`, control: null, point };
  return { mark: "pass", text: "Not a pause: pass to go on", control: null, point };
}
