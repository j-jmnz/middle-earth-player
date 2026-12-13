// Rules: alep.middle-earth-map, alep.exploring-middle-earth (data/rules/entries.json). The geometry of the Middle-earth Map: the ten Region cards 501001 to 501010 in a grid of 3 columns by 4 rows read from `state.regions.cells`; every function is pure.
import type { ScenarioState } from "../../../core/state.ts";
import type { Direction, RegionState } from "./types.ts";

export const COLS = 3;
export const ROWS = 4;

/** The Region cards in the order the grid lays them out (the printed numbers 1 to 10), a null for each gap. */
export const GRID_CODES: readonly (string | null)[] = ["501001", "501002", "501003", "501004", "501005", "501006", null, "501007", "501008", null, "501009", "501010"];

const STEP: Readonly<Record<Direction, readonly [number, number]>> = { north: [-1, 0], south: [1, 0], east: [0, 1], west: [0, -1], northeast: [-1, 1], southeast: [1, 1], southwest: [1, -1], northwest: [-1, -1] };
const ORTHOGONAL: readonly Direction[] = ["north", "east", "south", "west"];

/** The map of the game, or undefined when no region card was dealt. */
export const regionsOf = (state: Pick<ScenarioState, "regions">): RegionState | undefined => state.regions;

/** The region card with this code on the map, or null. */
export function regionByCode(state: ScenarioState, code: string): string | null {
  return state.regions?.cells.find((id) => id != null && state.cards[id]?.code === code) ?? null;
}

/** The region `from` lies next to in a direction, or null at an edge or a gap. */
export function neighborOf(regions: RegionState, from: string, direction: Direction): string | null {
  const at = regions.cells.indexOf(from);
  if (at < 0) return null;
  const [dRow, dCol] = STEP[direction];
  const row = Math.floor(at / COLS) + dRow;
  const col = (at % COLS) + dCol;
  return row < 0 || row >= ROWS || col < 0 || col >= COLS ? null : (regions.cells[row * COLS + col] ?? null);
}

/** The regions north, east, south and west of `from` (the moves of the travel phase). */
export const orthogonalNeighbors = (regions: RegionState, from: string): string[] => ORTHOGONAL.flatMap((direction) => neighborOf(regions, from, direction) ?? []);

/** Every region of the map. */
export const allRegions = (regions: RegionState): string[] => regions.cells.filter((id): id is string => id != null);
