// The triangle beside a number an effect changed, up for raised and down for lowered, so the change does not hang on colour (docs/design-system-table.md, Tokens
// and effects; Small phones). The effect pills (pieces.native.tsx, Badges) and the stat band (band/stat-band.native.tsx) draw it, and the pill's width counts it. Pure.
import { chipText, type StatBadge } from "../../cards/card-effects.ts";

/** The room the triangle takes after the number, in points at Medium. */
export const TICK = 4;

/** The triangle as a path, its left end at `x` and its middle at `mid`. */
export const tickPath = (x: number, mid: number, up: boolean, k = 1): string => (up ? `M ${x} ${mid + 1.5 * k} L ${x + 3.4 * k} ${mid + 1.5 * k} L ${x + 1.7 * k} ${mid - 2 * k} Z` : `M ${x} ${mid - 1.5 * k} L ${x + 3.4 * k} ${mid - 1.5 * k} L ${x + 1.7 * k} ${mid + 2 * k} Z`);

/** An effect pill's width: its icon, the number now, the triangle and 4 pt. */
export const chipWidth = (badge: StatBadge, measure: (text: string) => number, s: number): number => (16 + 1 + TICK + 4) * s + measure(chipText(badge));
