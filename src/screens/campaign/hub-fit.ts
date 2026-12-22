// How tall the current run's paintings are in a compact window (docs/design-system.md, Campaigns (campaign list)): their usual height
// where the hero's primary still ends above the dock, less in a window too short for that. Numbers are Medium's points; `tall` is the
// window's height over the UI scale.

/** What stands above and under the paintings: the head on two rows, the title's two lines, the next stop's name, Resume, and the gaps between them. */
const AROUND = 338;
/** The dock, and the least gap between it and the primary over it. */
const DOCK = 68;
const CLEAR = 10;
/** The gap between two seats' rows. */
export const ROW_GAP = 14;
/** The least a painting keeps: its marks and a name on two lines. */
const LEAST = 58;

/** The drop of the hero's words over its scene: less in a short or scaled window, so the primary under them stays on the first screen. */
export function heroDrop(tall: number): number {
  return Math.min(170, Math.max(60, tall - 700));
}

/**
 * A painting's height with `rows` seats: `usual`, or its even share of the room left when the primary must end above the dock.
 * `inset` is the phone's own room at the top and the foot, `extra` a line over the title.
 */
export function paintingHeight({ tall, rows, usual, inset = 0, extra = 0 }: { tall: number; rows: number; usual: number; inset?: number; extra?: number }): number {
  if (rows <= 0) return usual;
  const room = tall - inset - extra - AROUND - DOCK - CLEAR - heroDrop(tall) - ROW_GAP * (rows - 1);
  return Math.max(LEAST, Math.min(usual, Math.floor(room / rows)));
}
