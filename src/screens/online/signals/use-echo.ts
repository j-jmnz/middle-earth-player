// What this player sees of their own Point (docs/design-system-table.md, Live signals): the ring and the "You point ..." chip the other player's table shows, for a moment, and one line when the Point did not go. Both go by themselves.
import { useEffect, useState } from "react";

import type { CardPhrase } from "../../../campaign/online/protocol";
import { POINT_NOT_SENT } from "../../../play/words/online/signals";

/** How long the echo of a Point stays, in ms. */
export const ECHO_MS = 2500;
/** How long the line "The Point did not go" stays, in ms. */
export const NOTE_MS = 3000;

export type Echo = { at: string; count: number; say?: CardPhrase };

export function useEcho(): { echo: Echo | null; note: string | null; sent: (at: string, say?: CardPhrase) => void; refused: () => void } {
  const [echo, setEcho] = useState<Echo | null>(null);
  const [note, setNote] = useState<string | null>(null);
  // Each timer is cancelled when its mark changes or the layer goes.
  useEffect(() => {
    if (echo === null) return;
    const timer = setTimeout(() => setEcho(null), ECHO_MS);
    return () => clearTimeout(timer);
  }, [echo]);
  useEffect(() => {
    if (note === null) return;
    const timer = setTimeout(() => setNote(null), NOTE_MS);
    return () => clearTimeout(timer);
  }, [note]);
  // The two calls are made once, so a screen reader's actions that hold them need not be published again for each render.
  const [calls] = useState(() => ({ sent: (at: string, say?: CardPhrase) => setEcho((was) => ({ at, count: (was?.count ?? 0) + 1, ...(say === undefined ? {} : { say }) })), refused: () => setNote(POINT_NOT_SENT) }));
  return { echo, note, ...calls };
}
