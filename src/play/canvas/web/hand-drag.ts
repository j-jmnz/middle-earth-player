// The hand-off of a press on the lifted card to the phone's drag (docs/design-system-table.md, Pointer and keys; hand-gestures.canvaskit.ts): the phone's gesture is handed a
// press on the card's resting place (`grabPoint`), a first move past the slop that is still on the card (its pan picks the card up where it has gone past the slop, and
// counts the pointer's travel from there) and a move to where the pointer is, so the card is picked up and follows the pointer. Page events, with the pointer's own
// identity; nothing here sends an intent.
import { GRAB_STEP } from "../hand-hover.ts";

/**
 * A press while a card is lifted: the card it is on, where it started and the canvas it was on; `on` says whether a point of the table is still on the card as it was
 * drawn at the press; `drag` once the phone's drag has it.
 */
export type Press = { id: string; x: number; y: number; target: HTMLCanvasElement; pointerId: number; on: (x: number, y: number) => boolean; drag: boolean };

/** Hands the press to the phone's drag from `home` (the card's resting place, canvas coordinates), following the pointer event `event`. */
export function handToDrag(press: Press, home: { x: number; y: number }, event: PointerEvent): void {
  const box = press.target.getBoundingClientRect();
  const common = { pointerId: press.pointerId, pointerType: event.pointerType, button: 0, buttons: 1, bubbles: true, cancelable: true, composed: true, isPrimary: event.isPrimary };
  const at = (x: number, y: number) => ({ ...common, clientX: box.left + x, clientY: box.top + y });
  press.target.dispatchEvent(new PointerEvent("pointerdown", at(home.x, home.y)));
  press.target.dispatchEvent(new PointerEvent("pointermove", at(home.x, home.y + GRAB_STEP)));
  press.target.dispatchEvent(new PointerEvent("pointermove", { ...common, clientX: event.clientX, clientY: event.clientY }));
}
