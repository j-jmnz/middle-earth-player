// Whether the focused element is a keyboard's focus, or a gamepad's, for the web's focus ring (focus-ring.canvaskit.ts). A click focuses a control on the web too, and the browser says
// which it was (`:focus-visible`).

import { padActive } from "./gamepad/pad-store.ts";

/** The browser does not count a gamepad as a keyboard, so the pad's store answers for it. Nothing to ask (a render without a document, an element that cannot say) draws the ring. */
export function keyboardFocus(doc: { activeElement: { matches: (selector: string) => boolean } | null } | undefined): boolean {
  if (padActive()) return true;
  return doc?.activeElement?.matches(":focus-visible") !== false;
}
