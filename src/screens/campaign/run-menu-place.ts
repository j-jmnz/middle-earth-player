// Where a run's More menu stands (run-menu.tsx): frames are in window points, and the place is the popover's in the layer over the page.

export type Frame = { x: number; y: number; width: number; height: number };

// The gap between the button and the popover.
const GAP = 4;

/** Where the popover stands in its layer: under the button with their right edges level, or over it when it would run past the layer's foot. */
export function placeOf(anchor: Frame, layer: Frame, height: number): { top?: number; bottom?: number; right: number } {
  const right = Math.max(0, layer.x + layer.width - (anchor.x + anchor.width));
  const below = anchor.y - layer.y + anchor.height + GAP;
  if (below + height <= layer.height) return { top: below, right };
  return { bottom: Math.max(0, layer.y + layer.height - anchor.y + GAP), right };
}
