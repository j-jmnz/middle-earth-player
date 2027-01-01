// Whether this screen is waiting for the phone to turn to portrait (screen-orientation.ts, waitsForTurn). The end screens draw only their page
// meanwhile, so they are not drawn once at the table's landscape size and again in portrait (docs/design-system.md, Resolution and standalone outcome).
import { useEffect, useState } from "react";
import { Dimensions, Platform, useWindowDimensions } from "react-native";
import { useStore } from "zustand";

import { waitsForTurn } from "./screen-orientation.ts";
import { tableSettings } from "../table-settings.ts";
import { useIsTablet } from "../use-size-class.ts";

// The turn is certain for a window that fills the screen, but JavaScript hears of it only once its thread is free, which on a slow phone was
// over two seconds after the first draw. The cap there is only a last safety, so that the player always gets the buttons.
export const FULL_WINDOW_CAP_MS = 4000;
// A split or floating window may never turn.
export const PART_WINDOW_CAP_MS = 500;
// The part of each side of the screen that a window fills to count as the whole screen: system bars may be left out of it, a split takes more.
const FULL_SHARE = 0.8;

type Size = { width: number; height: number };

// Long side against long side, so a screen size read mid-turn, still the other way up, gives the same answer.
function turnCap(window: Size, screen: Size): number {
  const full = Math.max(window.width, window.height) >= FULL_SHARE * Math.max(screen.width, screen.height) && Math.min(window.width, window.height) >= FULL_SHARE * Math.min(screen.width, screen.height);
  return full ? FULL_WINDOW_CAP_MS : PART_WINDOW_CAP_MS;
}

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
    const cap = setTimeout(() => setHeld(false), turnCap(Dimensions.get("window"), Dimensions.get("screen")));
    return () => clearTimeout(cap);
  }, [held]);
  return held && waits;
}
