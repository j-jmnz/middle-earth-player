// Which thing the D-pad moves to (docs/design-system-table.md, Gamepad): the nearest one that way. One rule for a screen's controls and the table's cards, pure over rectangles so a test reads it.
import type { Direction } from "./pad-state.ts";

export type Box = { x: number; y: number; w: number; h: number };

// A thing off to the side costs this many times its distance along the way, so a move goes to what stands in line before what is merely close.
const ACROSS = 3;
// Among things in line, the one whose middle is nearest wins.
const MIDDLE = 0.2;

// The box turned so that the way of the move is always "right".
function facing(box: Box, to: Direction): Box {
  if (to === "right") return box;
  if (to === "left") return { x: -(box.x + box.w), y: box.y, w: box.w, h: box.h };
  if (to === "down") return { x: box.y, y: box.x, w: box.h, h: box.w };
  return { x: -(box.y + box.h), y: box.x, w: box.h, h: box.w };
}

/** The index of the nearest of `boxes` in the direction from `from`, or -1 when none lies that way. A box lies that way when its middle and its near edge are both past `from`'s, or it stands inside `from`. */
export function nearest(from: Box, boxes: readonly Box[], to: Direction): number {
  const a = facing(from, to);
  let best = -1;
  let cost = Infinity;
  boxes.forEach((box, index) => {
    const b = facing(box, to);
    if (b.x + b.w / 2 <= a.x + a.w / 2 + 1 || b.x < a.x - 1) return;
    const along = Math.max(0, b.x - (a.x + a.w));
    const gap = Math.max(0, b.y - (a.y + a.h), a.y - (b.y + b.h));
    // Off to the side and level with where the move starts: that is beside it, not that way. A control inside it, and a card that overlaps it, share most of the line.
    const shared = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (shared < Math.min(a.h, b.h) / 2 && b.x < a.x + a.w - Math.min(a.w, b.w) / 2) return;
    const middle = Math.abs(b.y + b.h / 2 - (a.y + a.h / 2));
    const next = along + ACROSS * gap + MIDDLE * middle;
    if (next < cost) {
      cost = next;
      best = index;
    }
  });
  return best;
}
