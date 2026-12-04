// Whether a hand scrub is open, on the web and the desktop: the phone's module (scrub-open.ts, imported without the file extension so the phone's bundle never sees this
// file) with one change, the card the canvas draws lifted: a finger's scrub card, else the card the mouse or the keys lifted (web/scrub-under.ts), which opens no scrub.
import { scrubUnder as scrubbed, subscribeScrub as subscribeScrubbed } from "./scrub-open";
import { pointerUnder, subscribePointer } from "./web/scrub-under.ts";

export { cancelScrub, onScrubCancel, scrubMoved, scrubOpen, setScrubOpen } from "./scrub-open";

/** The card under the finger, else the one the mouse or keys lifted (-1 for none). */
export function scrubUnder(): number {
  const finger = scrubbed();
  return finger >= 0 ? finger : pointerUnder();
}

export function subscribeScrub(listener: () => void): () => void {
  const first = subscribeScrubbed(listener);
  const second = subscribePointer(listener);
  return () => {
    first();
    second();
  };
}
