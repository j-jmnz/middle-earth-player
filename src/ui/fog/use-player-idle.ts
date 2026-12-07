// The app's one idle store (idle.ts) and what feeds it: a phone's touches come from the root layout (`notePlayer`); a page's pointer, key
// and wheel events, Android's Back and the app coming back to the front are heard here, while any fog reads the store (usePlayerIdle).
// A phone's on-screen keyboard is not heard: the fog can hold still under a player who only types.
import { useSyncExternalStore } from "react";
import { AppState, BackHandler } from "react-native";

import { idleStore } from "./idle.ts";

const store = idleStore({ now: () => Date.now(), set: (run, ms) => setTimeout(run, ms), clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>) });

/** Tells the fog the player touched the screen. */
export const notePlayer = (): void => store.note();

const PAGE_EVENTS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"] as const;
let heard = 0;
let unhear: (() => void) | null = null;

// The page's events and the app coming back to the front, heard while any fog reads the store.
function hear(): () => void {
  if (heard++ === 0) {
    const page = typeof document === "undefined" ? null : document;
    for (const event of PAGE_EVENTS) page?.addEventListener(event, notePlayer, { capture: true, passive: true });
    const front = AppState.addEventListener("change", (state) => {
      if (state === "active") notePlayer();
    });
    // Back is noted and left for the screen to handle.
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      notePlayer();
      return false;
    });
    unhear = () => {
      for (const event of PAGE_EVENTS) page?.removeEventListener(event, notePlayer, { capture: true });
      front.remove();
      back.remove();
    };
  }
  return () => {
    if (--heard === 0) {
      unhear?.();
      unhear = null;
    }
  };
}

function subscribe(listener: () => void): () => void {
  const stopHearing = hear();
  const stop = store.subscribe(listener);
  return () => {
    stop();
    stopHearing();
  };
}

const never = (): boolean => false;

/** Whether the player has left the screen alone for IDLE_MS. */
export function usePlayerIdle(): boolean {
  return useSyncExternalStore(subscribe, store.idle, never);
}
