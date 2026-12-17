// Quartiles of a histogram (value, how many games): the rounds of the games of a scenario, the end threat. A histogram is what the totals job reads, since a game has at most a few hundred rounds and the
// database groups the games for it. The rank is the nearest rank: the smallest value with at least that share of the games at or below it. Pure.
import type { Spread } from "./totals-types.ts";

export type Histogram = ReadonlyMap<number, number>;

export const sizeOf = (histogram: Histogram): number => [...histogram.values()].reduce((sum, n) => sum + n, 0);

export function addTo(into: Map<number, number>, value: number, n: number): void {
  into.set(value, (into.get(value) ?? 0) + n);
}

/** The value at a share (0 to 1) of the games, or null for no games. */
export function percentile(histogram: Histogram, share: number): number | null {
  const total = sizeOf(histogram);
  if (total === 0) return null;
  const rank = Math.max(1, Math.ceil(share * total));
  let seen = 0;
  for (const value of [...histogram.keys()].sort((a, b) => a - b)) {
    seen += histogram.get(value) ?? 0;
    if (seen >= rank) return value;
  }
  return null;
}

/** The quartiles of a histogram with at least `floor` games, else undefined. */
export function spreadOf(histogram: Histogram, floor: number): Spread | undefined {
  if (sizeOf(histogram) < floor) return undefined;
  const q1 = percentile(histogram, 0.25);
  const median = percentile(histogram, 0.5);
  const q3 = percentile(histogram, 0.75);
  return q1 === null || median === null || q3 === null ? undefined : { q1, median, q3 };
}
