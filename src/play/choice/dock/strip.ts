// The dock of the table that shows both players (docs/design-system-table.md, Both players): it stands at the right end of the shared row at the top, not in a column of its own. It is as tall as the row while
// it can be; a longer moment, and the rows of an open choice, grow it down over the half under it, on a ground of its own. Pure, so a test reads it.
import { HEAD_GAP, MOVE_STRIP, MOVE_STRIP_GAP } from "../../readouts/command-head.ts";
import { CONTAINER_RADIUS } from "../../../ui/radius.ts";
import { floatingSurface } from "../../../ui/surfaces.ts";
import type { TableTokens } from "../../../ui/tokens.ts";

/** `row`: the shared row's height. `most`: how far down the dock may reach. `move`: the height of the last move's line under it, 0 with none. In screen points. */
export type DockStrip = { row: number; most: number; move: number };

// The part of the canvas an open choice may cover: the hands stay in sight under it.
const MOST = 0.66;
// The dock's empty padding under its last row of pills (Medium's points): it may reach over the half's edge and cover nothing.
const EMPTY_FOOT = 16;

export function dockStrip(a: { row: number; canvas: number; hasMove: boolean }, s: number, text = 1): DockStrip {
  return { row: a.row, most: Math.max(a.row, Math.round(a.canvas * MOST)), move: a.hasMove ? Math.round((MOVE_STRIP * text + MOVE_STRIP_GAP + HEAD_GAP) * s) : 0 };
}

/** The height the dock lays its words, rows and buttons out in: the row less the last move's line, or all it may take while the choice's rows are open (the line then waits). */
export const stripRoom = (strip: DockStrip, trayOpen: boolean): number => (trayOpen ? strip.most : strip.row - strip.move);

/** The dock's ground once it is taller than the row, so no card of the half under it shows through its words; nothing while it stands in the row. */
export function stripGround(strip: DockStrip, dock: number, trayOpen: boolean, s: number, t: TableTokens) {
  if (!trayOpen && dock + strip.move - EMPTY_FOOT * s <= strip.row) return null;
  return { ...floatingSurface(t), borderBottomLeftRadius: CONTAINER_RADIUS * s, borderBottomRightRadius: CONTAINER_RADIUS * s };
}

// The body type's line (Medium's points).
const BODY_LINE = 20;

/** How a title that would be cut is drawn: two lines of body type where the words' window (`space`, dock/budget.ts) holds them, else one line of label type. The dock never grows over the half under it for a title. */
export function stripTitle(space: number, s: number, text: number): { size: "text-body" | "text-label"; lines: 1 | 2 } {
  return space + EMPTY_FOOT * s >= 2 * BODY_LINE * text * s ? { size: "text-body", lines: 2 } : { size: "text-label", lines: 1 };
}
