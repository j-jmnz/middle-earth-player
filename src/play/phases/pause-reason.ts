// Rules: none (a table setting). The dock's reason line (play/choice/dock/pause-reason-line.tsx; docs/design-system-table.md, Pauses and Always use): at a step's action
// window that is one of the player's pauses it says so and turns the pause off; once the player turned it off there, it puts it back. At any other window the dock says
// nothing about pauses, so the line never stands between the player and an ordinary Pass. Pure, so a test reads it.
import type { LegalIntent, ScenarioState } from "../../rules/engine/reduce.ts";
import type { Sheet } from "../choice/sheet-types.ts";
import { wordsNow, type Words } from "../../ui/words/index.ts";

import type { PauseOff } from "./pause-trail.ts";
import { windowPoint } from "./rail.ts";
import { passableWindow, windowKey, type StopSettings } from "./stops.ts";

// `mark`: the Pauses panel's mark for the line, a pause or a step the table passes. `control`: what the line's one control does.
export type PauseReason = { mark: "pause" | "pass"; text: string; control: "off" | "back"; point: string };


export function pauseReason(a: { game: ScenarioState; sheet: Sheet; legal: readonly LegalIntent[]; settings: StopSettings; off: PauseOff | null; w?: Words }): PauseReason | null {
  const w = a.w ?? wordsNow();
  const { game, sheet, settings } = a;
  if (!settings.stopsOn || !passableWindow(game, sheet, a.legal)) return null;
  const point = windowPoint(game)?.id ?? null;
  if (point == null) return null;
  if (settings.stops.includes(point)) return { mark: "pause", text: w.reasonYours, control: "off", point };
  if (a.off != null && a.off.point === point && a.off.window === windowKey(game)) return { mark: "pass", text: w.reasonOff, control: "back", point };
  return null;
}
