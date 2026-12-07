// Rules: none (a table setting). The dock's reason line turns a pause off or puts it back (docs/design-system-table.md, Pauses and Always use).
import { announce } from "../../../ui/announce.ts";
import { playSound } from "../../../ui/sound/sound.ts";
import { tableSettings } from "../../../ui/table-settings.ts";
import type { ScenarioState } from "../../../rules/engine/reduce.ts";
import { PAUSE_OFF_HERE } from "../../phases/pause-reason.ts";
import { pauseTrail } from "../../phases/pause-trail.ts";

import { pauseTurn } from "./pause-dock.ts";

/**
 * Takes the pause off the window the game is at (`off`), or puts it back (pause-dock.ts, pauseTurn). It writes the setting and sends nothing: the player then passes
 * as at any window. The top bar and the reason line say the pause is off until the player's next answer, and a screen reader hears the change.
 */
export function turnPause(game: ScenarioState, off: boolean, point: string): void {
  const turn = pauseTurn(game, tableSettings.getState().settings, off, point);
  if (!turn) return;
  tableSettings.getState().update(turn.settings);
  pauseTrail.getState().setOff(turn.off);
  playSound("ui.confirm");
  announce(off ? PAUSE_OFF_HERE : "This step is a pause again");
}
