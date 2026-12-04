// Which of the table's pointer events come from a finger (docs/design-system-table.md, Pointer and keys): a `contextmenu` the right click must leave alone, and a
// move the mouse's hover must leave alone. Chromium on Windows and Android turns a long press of a finger into a `contextmenu`, after the phone's own 350 ms hold
// has opened the preview: the right click must not act on it a second time (a pile's list would open and close). Chromium sends the event as a PointerEvent with its `pointerType`; an engine that does not gets the last press's type, and Chromium's
// `sourceCapabilities` answers for an event without either.

import { SCRUB_SLOP } from "../hand-scrub.ts";

// Chromium's `sourceCapabilities`: whether the device that fired the event also fires touch events.
type Source = { sourceCapabilities?: { firesTouchEvents?: boolean } | null };

type MenuEvent = MouseEvent & Source & { pointerType?: string };

const firedByTouch = (event: Source) => event.sourceCapabilities?.firesTouchEvents === true;

/** Whether the menu event came from a touch. `lastPress` is the `pointerType` of the last trusted `pointerdown` on the page. */
export function menuByTouch(event: MenuEvent, lastPress: string): boolean {
  if (event.pointerType) return event.pointerType === "touch";
  if (firedByTouch(event)) return true;
  return lastPress === "touch";
}

// Where the last finger was on the page, and whether it is still down: the mark the hover reads to tell a mouse's move from the one Windows sends for a finger.
export type TouchMark = { x: number; y: number; down: boolean } | null;

type MoveEvent = Source & { type: string; pointerType: string; clientX: number; clientY: number };

// A mouse move within the scrub's slop of the finger's point is the cursor Windows put there, not the mouse's own.
const near = (mark: { x: number; y: number }, event: MoveEvent) => Math.hypot(event.clientX - mark.x, event.clientY - mark.y) <= SCRUB_SLOP;

/**
 * Whether a pointer move comes from a finger, so the mouse's hover must not answer it (docs/design-system-table.md, Pointer and keys): a touch's own move, one
 * Chromium says a touch fired, or a mouse move while a finger is down or on the point a finger left. Windows puts the cursor where a finger touched and Chromium can
 * send that as a mouse move with no button down: on the hand it would raise the hand over the board and keep it up while the cursor rests there.
 */
export function moveByTouch(event: MoveEvent, mark: TouchMark): boolean {
  if (event.pointerType === "touch" || firedByTouch(event)) return true;
  return mark !== null && (mark.down || near(mark, event));
}

/**
 * The mark after a pointer event: a finger's event marks its point (down until it lifts); a mouse or pen move away from a lifted finger's point clears it, and so
 * does a mouse or pen press that is not the finger's (a lift the page never saw cannot leave the hover shut).
 */
export function touchMarkAfter(event: MoveEvent, mark: TouchMark): TouchMark {
  if (event.pointerType === "touch") return { x: event.clientX, y: event.clientY, down: event.type === "pointerdown" || event.type === "pointermove" };
  if (mark && event.type === "pointerdown" && !firedByTouch(event) && !near(mark, event)) return null;
  if (mark && !mark.down && event.type === "pointermove" && !near(mark, event)) return null;
  return mark;
}
