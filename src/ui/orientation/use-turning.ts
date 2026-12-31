// Whether this screen is waiting for the phone to turn to portrait (screen-orientation.ts, waitsForTurn). The end screens draw only their page
// meanwhile, so they are not drawn once at the table's landscape size and again in portrait (docs/design-system.md, Resolution and standalone outcome).
import { useEffect, useState } from "react";
import { Platform, useWindowDimensions } from "react-native";
import { useStore } from "zustand";

import { waitsForTurn } from "./screen-orientation.ts";
import { tableSettings } from "../table-settings.ts";
import { useIsTablet } from "../use-size-class.ts";

/** The longest a screen waits: a split screen may never turn, and the player must always get the buttons. */
export const TURN_CAP_MS = 500;

/** True from the first render while the turn is on its way; once false it stays false for as long as the screen is mounted. */
export function useTurning(): boolean {
  const { width, height } = useWindowDimensions();
  const option = useStore(tableSettings, (state) => state.settings.orientation);
  const tablet = useIsTablet();
  const waits = waitsForTurn({ os: Platform.OS, version: Number(Platform.Version), option, tablet, width, height });
  const [held, setHeld] = useState(waits);
  if (held && !waits) setHeld(false);
  useEffect(() => {
    if (!held) return;
    const cap = setTimeout(() => setHeld(false), TURN_CAP_MS);
    return () => clearTimeout(cap);
  }, [held]);
  return held && waits;
}
