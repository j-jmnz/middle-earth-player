// Whether a `contextmenu` event on the table comes from a finger (docs/design-system-table.md, Pointer and keys). Chromium on Windows and Android turns a long
// press of a finger into a `contextmenu`, after the phone's own 350 ms hold has opened the preview: the right click must not act on it a second time (a pile's list
// would open and close). Chromium sends the event as a PointerEvent with its `pointerType`; an engine that does not gets the last press's type, and Chromium's
// `sourceCapabilities` answers for an event without either.

type MenuEvent = MouseEvent & { pointerType?: string; sourceCapabilities?: { firesTouchEvents?: boolean } | null };

/** Whether the menu event came from a touch. `lastPress` is the `pointerType` of the last trusted `pointerdown` on the page. */
export function menuByTouch(event: MenuEvent, lastPress: string): boolean {
  if (event.pointerType) return event.pointerType === "touch";
  if (event.sourceCapabilities?.firesTouchEvents) return true;
  return lastPress === "touch";
}
