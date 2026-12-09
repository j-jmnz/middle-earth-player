// Rules: alep.cave, alep.caves-adjacent-connected, alep.caves-map-setup (data/rules/entries.json); ledger lines 304142:A:1 and the cave cards 304130 to 304141. The geometry of the Caves Map: twelve caves in a grid of 4 columns by 3 rows,
// read from `state.caves.cells`. Adjacent caves are orthogonal neighbours, connected or not; two adjacent caves are connected when both faces show a path on the border they share (the printed `caveEdges`). A distance is a count of
// grid steps, ignoring paths, damage and tokens. Every function is pure.
import type { PrintedCard } from "../../../core/printed.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { CavesState } from "./types.ts";

export const COLS = 4;
export const ROWS = 3;
type Cards = ReadonlyMap<string, PrintedCard>;
type Edge = "N" | "E" | "S" | "W";

/** The Caves Map of the game, or undefined when no Setup has laid one out. */
export function cavesOf(state: Pick<ScenarioState, "caves">): CavesState | undefined {
  return state.caves;
}

/** The column and row of a cave, or null when it is not on the map. */
export function cellOf(caves: CavesState, id: string): { row: number; col: number } | null {
  const at = caves.cells.indexOf(id);
  return at < 0 ? null : { row: Math.floor(at / COLS), col: at % COLS };
}

function cardAt(caves: CavesState, row: number, col: number): string | null {
  return row < 0 || row >= ROWS || col < 0 || col >= COLS ? null : (caves.cells[row * COLS + col] ?? null);
}

/** The caves next to this one, above, left, right, below (alep.caves-adjacent-connected): paths do not matter. */
export function neighbors(caves: CavesState, id: string): string[] {
  const cell = cellOf(caves, id);
  if (!cell) return [];
  return [cardAt(caves, cell.row - 1, cell.col), cardAt(caves, cell.row, cell.col - 1), cardAt(caves, cell.row, cell.col + 1), cardAt(caves, cell.row + 1, cell.col)].filter((other): other is string => other != null);
}

/** How many orthogonal steps lie between two caves, or null when one is not on the map. */
export function distance(caves: CavesState, a: string, b: string): number | null {
  const from = cellOf(caves, a);
  const to = cellOf(caves, b);
  return from && to ? Math.abs(from.row - to.row) + Math.abs(from.col - to.col) : null;
}

// The border of `from` that faces `to`, and the one of `to` that faces back.
function facing(caves: CavesState, from: string, to: string): [Edge, Edge] | null {
  const a = cellOf(caves, from);
  const b = cellOf(caves, to);
  if (!a || !b || Math.abs(a.row - b.row) + Math.abs(a.col - b.col) !== 1) return null;
  if (a.row === b.row) return a.col < b.col ? ["E", "W"] : ["W", "E"];
  return a.row < b.row ? ["S", "N"] : ["N", "S"];
}

/** Whether two caves are connected: adjacent, with a path on both faces of the border they share. */
export function connected(state: ScenarioState, cards: Cards, a: string, b: string): boolean {
  const caves = state.caves;
  const sides = caves ? facing(caves, a, b) : null;
  const first = state.cards[a];
  const second = state.cards[b];
  if (!sides || !first || !second) return false;
  return printedOf(cards, first.code).keywords.caveEdges.includes(sides[0]) && printedOf(cards, second.code).keywords.caveEdges.includes(sides[1]);
}

/** The caves connected to this one. */
export function connectedTo(state: ScenarioState, cards: Cards, id: string): string[] {
  const caves = state.caves;
  return caves ? neighbors(caves, id).filter((other) => connected(state, cards, id, other)) : [];
}

/** The caves up to `steps` grid steps away, not the cave itself. */
export function within(caves: CavesState, id: string, steps: number): string[] {
  return caves.cells.filter((other) => {
    const away = distance(caves, id, other);
    return other !== id && away != null && away <= steps;
  });
}

/** Whether every cave can be reached from the top-left cave through connected caves only (alep.caves-map-setup, step 2). */
export function allReachable(state: ScenarioState, cards: Cards): boolean {
  const caves = state.caves;
  const first = caves?.cells[0];
  if (!caves || !first) return false;
  const seen = new Set<string>([first]);
  const queue = [first];
  for (let at = 0; at < queue.length; at += 1) {
    for (const next of connectedTo(state, cards, queue[at] ?? "")) {
      if (seen.has(next)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return seen.size === caves.cells.length;
}

/** The cells of the map with two caves exchanged: only the grid changes, so each token, progress, damage and attachment goes with its card. */
export function swapCells(caves: CavesState, a: string, b: string): CavesState {
  return { ...caves, cells: caves.cells.map((id) => (id === a ? b : id === b ? a : id)) };
}

/** Whether the cave lies in the left half of the map (columns 1 and 2, alep.clues). */
export function inLeftHalf(caves: CavesState, id: string): boolean {
  const cell = cellOf(caves, id);
  return cell != null && cell.col < COLS / 2;
}

/** The cave the seat's token stands on, or null. */
export function caveOfSeat(state: Pick<ScenarioState, "caves">, seat: number): string | null {
  return state.caves?.at[seat] ?? null;
}

/** Whether this seat has moved since the round began (alep.caves-movement). */
export function movedThisRound(state: Pick<ScenarioState, "caves" | "round">, seat: number): boolean {
  return (state.caves?.movedIn[seat] ?? 0) === state.round;
}
