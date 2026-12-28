// A planned height that rounding never moves (docs/design-system-table.md, Command column). The dock is measured with its numbers row, or without it and the row counted
// back while the quest meter has it; each height is rounded, so the two sums differ by up to a point for one and the same dock. Whatever is planned from the height
// (the meter, the rows' reach, the lines of the words and the rows) could then answer differently in the two states and flip between them on every frame.
import { useState } from "react";

// The most two sums of rounded heights of one dock differ by, in points.
const ROUNDING = 1;

/** The height to plan with: the one `held` while `next` is within rounding of it, else `next`. */
export function steadied(held: number, next: number): number {
  return Math.abs(next - held) <= ROUNDING ? held : next;
}

/** `value`, held through rounding (steadied). */
export function useSteady(value: number): number {
  const [held, setHeld] = useState(value);
  const steady = steadied(held, value);
  if (steady !== held) setHeld(steady);
  return steady;
}
