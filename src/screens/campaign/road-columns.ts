// Where the path's stops sit across the road, as fractions of its width (docs/design-system.md, Campaign path): two columns, or a
// wandering line where the road is wide enough that a stop never covers the name under the one before it. Pure, so a test reads it.

const NARROW = [0.27, 0.73];
// No stop is closer to the one before it than WIDE_STEP of the width.
const WIDE = [0.14, 0.38, 0.62, 0.86, 0.6, 0.34, 0.58, 0.82];
export const WIDE_STEP = 0.24;
// Half a name's width, as a share of the current stop's diameter: a two-line scenario name under a stop.
const NAME_HALF = 0.57;

/** The columns of a road `width` wide whose largest stop is `current` across; `wide` asks for the wandering line. */
export function roadColumns(width: number, current: number, wide: boolean): { columns: readonly number[]; wandering: boolean } {
  const wandering = wide && width * WIDE_STEP >= current / 2 + current * NAME_HALF;
  return { columns: wandering ? WIDE : NARROW, wandering };
}
