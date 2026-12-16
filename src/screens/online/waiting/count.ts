// The seconds the waiting room shows while the room counts down to the deal (docs/architecture.md, Online session, The screens). The room's stamp (`RoomView.dealAt`, its own clock) says that a count runs and which one; a device
// counts `DEAL_COUNT_MS` from the moment it first saw that stamp, so a device whose clock is wrong shows the same seconds as the other one, give or take the time a message takes.
import { useEffect, useState } from "react";

import { DEAL_COUNT_MS } from "../../../campaign/online/protocol";

const FULL = Math.ceil(DEAL_COUNT_MS / 1000);

/** The whole seconds left of a count that began at `since`, at least 1 (the room deals when it ends, and the screen then changes). */
export const secondsLeft = (since: number, now: number): number => Math.max(1, Math.ceil((since + DEAL_COUNT_MS - now) / 1000));

/** The seconds left of the count with this stamp, or null while no count runs. A new stamp starts the count again at its full length. */
export function useDealSeconds(dealAt: number | null): number | null {
  const [left, setLeft] = useState<{ stamp: number; seconds: number } | null>(null);
  useEffect(() => {
    if (dealAt === null) return;
    const since = Date.now();
    const timer = setInterval(() => setLeft({ stamp: dealAt, seconds: secondsLeft(since, Date.now()) }), 200);
    return () => clearInterval(timer);
  }, [dealAt]);
  if (dealAt === null) return null;
  return left?.stamp === dealAt ? left.seconds : FULL;
}
