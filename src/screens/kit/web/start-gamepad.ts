// Starts the gamepad for the life of the page (docs/design-system-table.md, Gamepad; started by splash-glow.canvaskit.tsx): the reading and what the buttons do are src/ui/web/gamepad, and this gives them
// what only the screens have, the way back and the fog's idle clock.
import { router } from "expo-router";

import { notePlayer } from "../../../ui/fog/use-player-idle";
import { padHandlers } from "../../../ui/web/gamepad/pad-actions";
import { startPadLoop } from "../../../ui/web/gamepad/pad-loop";
import { goBack } from "../../nav/go-back";

let started = false;

export function startGamepad(): void {
  if (started || typeof window === "undefined") return;
  started = true;
  startPadLoop(padHandlers({ back: () => goBack(router, "/"), note: notePlayer }));
}
