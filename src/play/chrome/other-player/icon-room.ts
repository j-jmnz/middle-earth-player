// The room the picture-in-picture icon takes after a seat's dial, and its 44 pt target over the label before it (window-icon.tsx). Pure, in screen points at the UI scale `s`.
import { TOUCH_FLOOR, touch } from "../../../ui/ui-scale.ts";
import { DIAL_GAP } from "../top-bar-layout.ts";

/** The icon on a phone on its side, and in any taller window. */
const ICON_SHORT = 16;
const ICON = 20;
/** With the labels under the rings nothing stands between a ring and the icon: the room is wider, so the target stays off the ring's middle. */
const CAPTIONED_ROOM = 32;

/** `width`: the room in the dials' row. `over`: how far the target reaches into the gap to the next dial, half of it. `target`: its width, back over the label. */
export function iconRoom(at: { short: boolean; captioned: boolean; s: number }): { icon: number; width: number; over: number; target: number } {
  const icon = (at.short ? ICON_SHORT : ICON) * at.s;
  return { icon, width: at.captioned ? CAPTIONED_ROOM * at.s : icon, over: (DIAL_GAP / 2) * at.s, target: touch(at.s, TOUCH_FLOOR) };
}
