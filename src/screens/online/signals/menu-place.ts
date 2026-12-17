// Where the card menu stands beside a card (card-menu.tsx). Pure.
import type { Rect } from "../../../play/layout/layout";

const GAP = 10;

/** Where the popover stands for a card: right of it, or left when that would leave the frame, its top level with the card's top and kept inside. Pure. */
export function menuPlace(rect: Rect, frame: { width: number; height: number }, width: number, height: number): { left: number; top: number; origin: string } {
  const right = rect.x + rect.w + GAP;
  const flip = right + width > frame.width;
  const left = Math.max(0, flip ? rect.x - GAP - width : right);
  const top = Math.min(Math.max(0, rect.y), Math.max(0, frame.height - height));
  return { left, top, origin: flip ? "right top" : "left top" };
}
