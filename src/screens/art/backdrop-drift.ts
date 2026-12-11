import { useIsFocused } from "expo-router";
import { useStore } from "zustand";

import { useReduceMotion } from "../../ui/motion-run";
import { tableSettings } from "../../ui/table-settings";
import { useLowPower } from "../../ui/fog/low-power";
import { usePlayerIdle } from "../../ui/fog/use-player-idle";

/**
 * Whether the backdrop moves now (the fog's drift, or Mordor's embers): only on the screen in front (screens under it stay mounted, and would draw for nothing), never under
 * reduced motion, not when the Moving background setting is off, not while the phone saves power (useLowPower), and not once the player has
 * left the screen alone (usePlayerIdle), where it holds where it is until the next touch. A backgrounded app draws no frames, so it stops there on its own.
 */
export function useDriftRunning(): boolean {
  const focused = useIsFocused();
  const reduceMotion = useReduceMotion();
  const fogDrift = useStore(tableSettings, (state) => state.settings.fogDrift);
  const idle = usePlayerIdle();
  const lowPower = useLowPower();
  return focused && !reduceMotion && fogDrift && !idle && !lowPower;
}
