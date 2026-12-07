// Rules: none (a table setting). The dock's reason line turns a pause off or puts it back (docs/design-system-table.md, Pauses and Always use).
import { announce } from "../../../ui/announce.ts";
import { playSound } from "../../../ui/sound/sound.ts";
import { tableSettings } from "../../../ui/table-settings.ts";
import type { ScenarioState } from "../../../rules/engine/reduce.ts";
import { pauseWord } from "../../phases/pause-rows.ts";
import { PAUSE_OFF_HERE } from "../../phases/pause-reason.ts";
import { pauseTrail } from "../../phases/pause-trail.ts";
import { stepChange } from "../../phases/stop-presets.ts";
import { windowKey } from "../../phases/stops.ts";

/**
 * Takes the pause off the window the game is at (`off`), or puts it back. It writes the setting and sends nothing: the player then passes as at any window.
 * The top bar and the reason line say the pause is off until the player's next answer (pause-trail.ts), and a screen reader hears it.
 */
export function turnPause(game: ScenarioState, off: boolean, point: string): void {
  const current = tableSettings.getState().settings;
  const pauses = current.stopsOn && current.stops.includes(point);
  if (pauses !== off) return;
  tableSettings.getState().update(stepChange(current, point));
  pauseTrail.getState().setOff(off ? { window: windowKey(game), point, word: pauseWord(point) } : null);
  playSound("ui.confirm");
  announce(off ? PAUSE_OFF_HERE : "You pause here again");
}
