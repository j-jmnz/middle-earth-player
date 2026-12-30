// The sizes and the place of the other player's window (docs/design-system-table.md, The other player's window): how many cards stand in a row, which cards the room holds, where the
// window opens and how it stays whole on the screen. Pure, in screen points; the sizes below are Medium's and `s` is the UI scale (ui-scale.ts).

/** The two sizes of the window: `short` on a phone on its side (size-class.ts, isShortWindow), else the large one, three cards in a row. */
export type WindowLook = {
  portrait: number;
  // The least and the most a character's cell takes, and the least an enemy's does: an enemy's name is longer. A row shares the room it has among its cells.
  cell: number;
  wideCell: number;
  enemyCell: number;
  name: number;
  nameLine: number;
  // The room over a name (the chip reaches past the portrait) and under it.
  gap: number;
  // The room over the first row (in the large window the grab bar and the X stand there, clear of the cards), the column of the dial, and the short window's column of the X and the move button.
  head: number;
  side: number;
  close: number;
  dial: number;
  perRow: number;
};

export const SMALL_LOOK: WindowLook = { portrait: 44, cell: 58, wideCell: 72, enemyCell: 76, name: 11, nameLine: 14, gap: 8, head: 16, side: 60, close: 44, dial: 38, perRow: 5 };
export const LARGE_LOOK: WindowLook = { portrait: 60, cell: 84, wideCell: 100, enemyCell: 84, name: 13, nameLine: 17, gap: 10, head: 44, side: 68, close: 0, dial: 42, perRow: 3 };
/** The fewest character cells a row keeps, so the window's words and its dial have room, and the fewest where the room is too narrow for them. */
const LEAST = 3;
const NARROW = 2;
/** How far the window's words follow the phone's own text size: the rows count it, and the texts are held to it (`maxFontSizeMultiplier`). */
export const TEXT_GROWS = 1.3;
export const textGrowth = (fontScale: number): number => Math.max(1, Math.min(TEXT_GROWS, fontScale));
/** The padding round the window's cards, and the least room it leaves to the screen's edge. */
export const WINDOW_PAD = 10;
export const EDGE = 4;
/** The line of words and the All cards button under the short window's cards. */
export const FOOT = 44;

export const lookOf = (short: boolean): WindowLook => (short ? SMALL_LOOK : LARGE_LOOK);
const rowHeight = (look: WindowLook, text: number): number => look.portrait + look.gap + look.nameLine * text;

export type WindowRow = { kind: "enemies" | "characters"; ids: readonly string[] };
/** `hidden`: the cards the room cannot hold, told by a "+n" in the last cell. `cell`, `enemyCell`: the width of a cell in screen points. */
export type WindowPlan = { rows: readonly WindowRow[]; hidden: number; cell: number; enemyCell: number; width: number; height: number };

function chunks(ids: readonly string[], size: number): string[][] {
  const out: string[][] = [];
  for (let at = 0; at < ids.length; at += size) out.push(ids.slice(at, at + size));
  return out;
}

/**
 * The rows and the size of the window for the cards it draws: the enemies first, then the characters. A row holds as many cards as the look gives and grows wider only while the rows do not fit the room's
 * height. Where even the widest rows do not fit, the last cell counts the cards left out. `foot` is the short window's line under the cards; `text` is the growth of its words (textGrowth).
 */
export function windowPlan(at: { enemies: readonly string[]; characters: readonly string[]; room: { width: number; height: number }; look: WindowLook; foot: boolean; text?: number; s: number }): WindowPlan {
  const { look, s } = at;
  const around = 2 * WINDOW_PAD + look.side + look.close;
  const footing = at.foot ? FOOT : 0;
  const tall = at.room.height / s - look.head - WINDOW_PAD - footing;
  const row = rowHeight(look, at.text ?? 1);
  const fits = Math.max(1, Math.floor(tall / row));
  const wide = at.room.width / s - around;
  const most = Math.max(NARROW, Math.floor(wide / look.cell));
  const enemiesIn = (columns: number) => Math.max(1, Math.floor((columns * look.cell) / look.enemyCell));
  const rowsAt = (columns: number): WindowRow[] => [
    ...chunks(at.enemies, enemiesIn(columns)).map((ids): WindowRow => ({ kind: "enemies", ids })),
    ...chunks(at.characters, columns).map((ids): WindowRow => ({ kind: "characters", ids })),
  ];
  const wanted = Math.max(at.characters.length, Math.ceil((at.enemies.length * look.enemyCell) / look.cell), LEAST);
  let columns = Math.min(wanted, look.perRow, most);
  while (rowsAt(columns).length > fits && columns < most) columns += 1;
  const all = rowsAt(columns);
  const kept = all.slice(0, fits);
  const last = kept.at(-1);
  const cut = all.slice(fits).reduce((sum, row) => sum + row.ids.length, 0);
  // The count stands in the last cell of the last row, and takes that cell's card with it only when the row is full.
  const full = last != null && last.ids.length >= (last.kind === "enemies" ? enemiesIn(columns) : columns);
  const rows = cut > 0 && last != null && full ? [...kept.slice(0, -1), { ...last, ids: last.ids.slice(0, -1) }] : kept;
  const hidden = cut > 0 && full ? cut + 1 : cut;
  const cell = Math.max(look.cell, Math.min(look.wideCell, wide / columns));
  const enemyCell = Math.min(look.wideCell * 1.3, (columns * cell) / enemiesIn(columns));
  return { rows, hidden, cell: cell * s, enemyCell: enemyCell * s, width: (around + columns * cell) * s, height: (look.head + Math.max(1, rows.length) * row + WINDOW_PAD + footing) * s };
}

export type Place = { x: number; y: number };
export type Size = { width: number; height: number };
/** The part of the screen the window may stand in: its edges, inside the safe-area insets. */
export type Bounds = { left: number; top: number; right: number; bottom: number };

/** `place` moved as little as it must be for the whole window to stand inside `bounds`. */
export function keptInside(place: Place, size: Size, bounds: Bounds): Place {
  "worklet";
  return {
    x: Math.max(bounds.left + EDGE, Math.min(place.x, bounds.right - EDGE - size.width)),
    y: Math.max(bounds.top + EDGE, Math.min(place.y, bounds.bottom - EDGE - size.height)),
  };
}

/** The dock's column: its left edge, and its free part from the bar's foot to `bottom` (the dock's top). `taken`: the quest's numbers are drawn there, so no part of it is free. */
export type Column = { left: number; bottom: number; taken: boolean };

/**
 * Where the window opens the first time: in the free part of the dock's column where it fits there, else against the right end of the table's own area, under the bar, so the dock's buttons and numbers stay
 * clear. `tallest` is the height with all the cards: the side is chosen for it, so the window keeps its side when it shows more of them.
 */
export function startPlace(size: Size, at: { bounds: Bounds; barBottom: number; column: Column; tallest?: number }): Place {
  const y = at.barBottom + EDGE;
  const inColumn = !at.column.taken && y + Math.max(size.height, at.tallest ?? 0) + EDGE <= at.column.bottom;
  const width = at.bounds.right - at.column.left;
  // A window a little wider than the column reaches over the table beside it.
  const middle = at.column.left + (width - size.width) / 2;
  return keptInside(inColumn ? { x: middle, y } : { x: at.column.left - 2 * EDGE - size.width, y }, size, at.bounds);
}

/** The table's own area, clear of the bar and of the dock's column: the room the window's size is made for and its corners are taken from, so a window that is moved without a drag never lies on the dock. */
export const tableArea = (at: { bounds: Bounds; barBottom: number; column: Column }): Bounds => ({ ...at.bounds, top: at.barBottom, right: at.column.left });

/** The next corner of the table's area (`tableArea`), clockwise from the one the window is nearest to: what the grab bar does on a click or a key. */
export function nextCorner(place: Place, size: Size, bounds: Bounds): Place {
  const spots: Place[] = [
    { x: bounds.left, y: bounds.top },
    { x: bounds.right, y: bounds.top },
    { x: bounds.right, y: bounds.bottom },
    { x: bounds.left, y: bounds.bottom },
  ].map((corner) => keptInside(corner, size, bounds));
  const far = (spot: Place) => Math.hypot(spot.x - place.x, spot.y - place.y);
  const nearest = spots.reduce((best, spot, index) => (far(spot) < far(spots[best] ?? spot) ? index : best), 0);
  return spots[(nearest + 1) % spots.length] ?? place;
}
