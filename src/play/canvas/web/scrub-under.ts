// The card the web's mouse or keys have lifted (docs/design-system-table.md, Pointer and keys): the hover's lift is not a scrub, so it must not open one (Back, Undo and the
// table's keys read scrub-open.ts), yet the canvas draws the lifted copy of that card on top of its neighbours from the same store a scrub's finger fills.
// scrub-open.canvaskit.ts merges this store into the phone's `scrubUnder` and `subscribeScrub`, which the canvas reads.
import type { SharedValue } from "react-native-reanimated";

import type { Rect } from "../../layout/layout.ts";

/**
 * The mouse's lift as the canvas draws it (hand-scrub.canvaskit.tsx): where each hand card stands lifted, the lifted card and its clock (0 to 1), and the card it
 * left and that card's way back down (1 to 0). Its own values, apart from the finger's scrub.
 */
export type MouseLift = { places: readonly Rect[]; index: SharedValue<number>; lift: SharedValue<number>; left: SharedValue<number>; drop: SharedValue<number> };

/** What a lift `up` of the way (0 to 1) adds to a resting card's pose: straight to its lifted place, its fan tilt eased out, at its own size. */
export function mousePose(slot: Rect & { tilt: number }, place: Rect, up: number): { dx: number; dy: number; rot: number } {
  "worklet";
  return { dx: (place.x + place.w / 2 - (slot.x + slot.w / 2)) * up, dy: (place.y + place.h / 2 - (slot.y + slot.h / 2)) * up, rot: -slot.tilt * up };
}

let under = -1;
const listeners = new Set<() => void>();

/** The card the mouse or keys have lifted (-1 for none). */
export function pointerUnder(): number {
  return under;
}

export function subscribePointer(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The hand's lift moved to card `next` (-1 for none, when the hand goes down). */
export function setScrubUnder(next: number): void {
  if (under === next) return;
  under = next;
  listeners.forEach((listener) => listener());
}
