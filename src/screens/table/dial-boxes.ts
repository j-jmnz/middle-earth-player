// The places of the top bar's seat threat dials, for what draws over the table (docs/design-system-table.md, Live signals: Point at a threat dial). The bar measures each dial's box in its row; this hook turns them into
// the box's left edge and width from the table's left edge (the row's scroll taken off) and hands them over whenever one differs. An online table gives `publish`; local play gives none and nothing is measured for it.
import { useEffect, useEffectEvent, useState } from "react";

import { seatDialId, TOP_BAR } from "../../play/chrome/top-bar-layout";
import type { SpotRect } from "../../play/layout/spots";

export type DialBox = { seat: number; x: number; w: number; h: number };

/** `origin`: the row's left edge from the table's left edge (the bar's own, its side padding, less the row's scroll offset). */
export function useDialBoxes(publish: ((boxes: readonly DialBox[]) => void) | undefined, seats: number, boxes: ReadonlyMap<string, { x: number; w: number; h: number }>, origin: number): void {
  const live = publish !== undefined;
  const tell = useEffectEvent((made: readonly DialBox[]) => publish?.(made));
  useEffect(() => {
    if (!live || seats < 2) return;
    const made: DialBox[] = [];
    for (let seat = 0; seat < seats; seat += 1) {
      const box = boxes.get(seatDialId(seat));
      if (box && box.w > 0) made.push({ seat, x: origin + box.x, w: box.w, h: box.h });
    }
    tell(made);
  }, [live, seats, boxes, origin]);
  useEffect(() => {
    if (!live) return;
    return () => tell([]);
  }, [live]);
}

const sameBoxes = (a: readonly DialBox[], b: readonly DialBox[]): boolean => a.length === b.length && a.every((one, at) => one.seat === b[at]?.seat && one.x === b[at]?.x && one.w === b[at]?.w && one.h === b[at]?.h);

/**
 * The dials as places of the layer over the canvas: each dial's measured rect in the layer's points, above the layer's top edge (a negative y), its foot `peekRoom` and the bar's room under the dial above it. The layer's
 * top is the canvas's top, so a chip placed below a dial stands at the canvas's top edge under it, and the place menu opens there. The dial's height is the measured one: the dial's own size is capped by the Text size,
 * the bar's is not.
 */
export function dialSpots(boxes: readonly DialBox[], peekRoom: number, s: number): SpotRect[] {
  return boxes.flatMap((box) => {
    if (box.seat !== 0 && box.seat !== 1) return [];
    const foot = peekRoom + Math.max(0, (TOP_BAR * s - box.h) / 2);
    return [{ spot: box.seat === 0 ? ("threat:0" as const) : ("threat:1" as const), rect: { x: box.x, y: -(foot + box.h), w: box.w, h: box.h } }];
  });
}

/**
 * Keeps the bar's measured dial boxes and publishes their places again when they, the peek room above the canvas or the UI scale change (a dial that did not move still moves when the room above the canvas does).
 * Returns what the bar's `onDialBoxes` calls, or undefined where the table publishes nothing (local play).
 */
export function useDialSpots(publish: ((spots: readonly SpotRect[]) => void) | undefined, peekRoom: number, s: number): ((boxes: readonly DialBox[]) => void) | undefined {
  const [boxes, setBoxes] = useState<readonly DialBox[]>([]);
  const live = publish !== undefined;
  const tell = useEffectEvent((spots: readonly SpotRect[]) => publish?.(spots));
  useEffect(() => {
    if (live) tell(dialSpots(boxes, peekRoom, s));
  }, [live, boxes, peekRoom, s]);
  useEffect(() => {
    if (!live) return;
    return () => tell([]);
  }, [live]);
  return live ? (made) => setBoxes((was) => (sameBoxes(was, made) ? was : made)) : undefined;
}
