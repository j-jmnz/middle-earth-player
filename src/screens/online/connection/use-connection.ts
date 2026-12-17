// The player's own connection as a screen reads it: the phase (nothing, the banner, or the line that the connection is back) and the clock of the banner's countdown. A timer runs only while it has work, and each is cancelled
// when the status changes or the screen goes; the effects are safe to run again (React Activity).
import { useEffect, useState } from "react";

import type { OnlineStore } from "../../../campaign/online";
import { BACK_MS, DOWN_GRACE_MS, connectionDown, phaseAfter, type ConnectionPhase } from "./view";

export function useConnectionPhase(store: OnlineStore): ConnectionPhase {
  const [phase, setPhase] = useState<ConnectionPhase>("up");
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let down = connectionDown(store.getSnapshot().status);
    const clear = () => {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    };
    // The banner waits out the grace; a connection that comes back says so for a moment.
    const goDown = () => {
      clear();
      setPhase((was) => phaseAfter(was, "down"));
      timer = setTimeout(() => setPhase((was) => phaseAfter(was, "down-for-grace")), DOWN_GRACE_MS);
    };
    const goUp = () => {
      clear();
      setPhase((was) => phaseAfter(was, "up"));
      timer = setTimeout(() => setPhase((was) => phaseAfter(was, "back-done")), BACK_MS);
    };
    if (down) goDown();
    const off = store.subscribe(() => {
      const now = connectionDown(store.getSnapshot().status);
      if (now === down) return;
      down = now;
      if (down) goDown();
      else goUp();
    });
    return () => {
      off();
      clear();
    };
  }, [store]);
  return phase;
}

/** The time, read again every `every` ms while the screen that asks is mounted: the banner's countdown (each second; it is mounted only while the connection is down) and the time the other player has been away (each 15 seconds). */
export function useNow(every: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [every]);
  return now;
}

/** How often the time away is read again, in ms. */
export const AWAY_TICK_MS = 15_000;
