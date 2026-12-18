// Rules: dcce.island-map, dcce.exploration, dcce.uncharted (data/rules/entries.json). The Island Map as the table shows it (docs/design-system-table.md, The Island Map): a chip in the top bar and a reading panel, both drawn from
// one readout of the game. Pure, so a test reads it. Nothing here changes the game, and nothing here says what lies on the facedown side of a location: a location lying Uncharted side up is "Lost Island" (or, in the
// Temple column, "Temple of the Deceived") and nothing else, as the staging area and the card preview show it (shown-name.ts).
import { colsOf, islandOf, COLS, ROWS } from "../../rules/families/island/map.ts";
import { islandMayTravel } from "../../rules/families/island/travel.ts";
import { questPointsOf } from "../../rules/quest/quest.ts";
import type { PrintedCard } from "../../rules/core/printed.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import { cardsUnder } from "../../rules/core/zones.ts";

import { LOST_ISLAND_NAME, TEMPLE_NAME } from "../words/scenarios/uncharted.ts";
import { wordsNow, type Words } from "../../ui/words/index.ts";
import { touch } from "../../ui/ui-scale.ts";

export { COLS, ROWS, TEMPLE_NAME };


/** How a location of the map is drawn: covered (Uncharted side up, its real side facedown), revealed (flipped over, shows the location it is, but the players have not traveled from it), explored (the players traveled
 * from it, dcce.exploration), or the active one, where the marker stands. */
export type IslandState = "covered" | "revealed" | "explored" | "active";

export type IslandCell = {
  id: string;
  row: number;
  col: number;
  state: IslandState;
  // Next to the active location, so in the staging area: the players may travel to it once the active location is full.
  next: boolean;
  // In the Temple column, whose locations cost the Gate Key to travel to while covered.
  temple: boolean;
  // A secret lies facedown under it (what it is, nobody knows until it is flipped).
  secret: boolean;
  name: string;
  progress: number;
  // The quest points of a location that shows its real side; null for a covered one (a Lost Island has none).
  points: number | null;
};

export type IslandReadout = {
  cells: readonly IslandCell[];
  // The columns of the map: five, or six on the Nightmare map of the Temple of the Deceived (the Temple column is the last).
  cols: number;
  active: IslandCell | null;
  // How many locations are in the staging area.
  staging: number;
  // The active location is full, so the players may travel from it.
  mayTravel: boolean;
  // How many locations still lie covered, and how many the players have explored (traveled from).
  covered: number;
  explored: number;
};

function nameOf(game: ScenarioState, id: string, cards: ReadonlyMap<string, PrintedCard>, temple: boolean): string {
  const card = game.cards[id];
  const printed = card ? cards.get(card.code) : undefined;
  if (!card || !printed) return LOST_ISLAND_NAME;
  // Covered, a location is what its Uncharted side says it is; the card's code and name are not read (they are the facedown side's).
  if (card.face === "B") return temple ? TEMPLE_NAME : LOST_ISLAND_NAME;
  return printed.name;
}

const place = (row: number, col: number, w: Words): string => w.imPlace({ row: row + 1, col: col + 1 });
const progressWords = (progress: number, points: number | null, w: Words): string => (points == null ? (progress > 0 ? w.imProgress({ progress }) : "") : w.imProgressOf({ progress, points }));

/** What a screen reader says of a cell, in the table's language (read when the cell is drawn, so a readout built once speaks the language it is read in). */
export function cellWords(cell: IslandCell, w: Words = wordsNow()): string {
  return [
    `${place(cell.row, cell.col, w)}: ${cell.name}`,
    cell.state === "active" ? w.imStateActive : cell.state === "covered" ? w.imStateCovered : cell.state === "revealed" ? w.imStateRevealed : w.imStateExplored,
    cell.next ? w.imNext : "",
    progressWords(cell.progress, cell.points, w),
    cell.secret ? w.imSecretUnder : "",
  ]
    .filter((part) => part !== "")
    .join(", ");
}

/** The map as the table draws it, or null in a game with no Island Map. */
export function islandReadout(game: ScenarioState, cards: ReadonlyMap<string, PrintedCard>): IslandReadout | null {
  const island = islandOf(game);
  if (!island) return null;
  const cols = colsOf(island);
  const cells = island.cells.map((id, at): IslandCell => {
    const card = game.cards[id];
    const row = Math.floor(at / cols);
    const col = at % cols;
    const temple = col === cols - 1;
    const state: IslandState = id === game.activeLocation ? "active" : card?.face === "B" ? "covered" : island.explored?.includes(id) ? "explored" : "revealed";
    const next = card?.zone === "staging";
    const printed = card ? cards.get(card.code) : undefined;
    const points = state === "covered" || !card || !printed ? null : questPointsOf(game, card, cards);
    const progress = card?.progress ?? 0;
    const secret = temple && cardsUnder(game, id).length > 0;
    const name = nameOf(game, id, cards, temple);
    return { id, row, col, state, next, temple, secret, name, progress, points };
  });
  const active = cells.find((cell) => cell.state === "active") ?? null;
  return { cells, cols, active, staging: cells.filter((cell) => cell.next).length, mayTravel: islandMayTravel(game, cards), covered: cells.filter((cell) => cell.state === "covered").length, explored: cells.filter((cell) => cell.state === "explored").length };
}

/** What the chip says: "Island Map, active: row 2, column 1, Cursed Temple, 3 locations in staging, 2 of 15 explored, the players may not travel yet". */
export function chipWords(readout: IslandReadout, w: Words = wordsNow()): string {
  const active = readout.active;
  const where = active ? w.imActiveAt({ place: place(active.row, active.col, w), name: active.name }) : w.imNoActive;
  return `${w.imTitle}, ${where}, ${w.imInStaging({ count: readout.staging })}, ${w.imExplored({ explored: readout.explored, total: readout.cells.length })}, ${readout.mayTravel ? w.imMayTravel : w.imMayNotTravel}`;
}

/** The one or two lines a tile shows (the second is smaller): a covered one "?", the active one the marker over its progress, an explored one its progress or a check over its quest points, a revealed one its progress. */
export function tileMarks(cell: Pick<IslandCell, "state" | "progress" | "points">): readonly [string, string | null] {
  const progress = cell.points == null ? null : `${cell.progress}/${cell.points}`;
  if (cell.state === "covered") return ["?", null];
  if (cell.state === "active") return ["\u25CF", progress];
  if (cell.state === "explored") return cell.progress > 0 && progress ? [progress, null] : ["\u2713", cell.points == null ? null : String(cell.points)];
  return [progress ?? "", null];
}

/** The line under the grid: where the players stand and what they need to travel on. */
export function standingWords(readout: IslandReadout, w: Words = wordsNow()): string {
  const active = readout.active;
  if (!active) return w.imNoneActive;
  const need = active.points == null ? "" : active.progress >= active.points ? w.imFull : w.imNeeds({ more: active.points - active.progress });
  const columns = readout.cols - 1 - active.col;
  const temple = columns > 0 ? w.imTempleRight({ columns }) : w.imMarkerTemple;
  return `${w.imMarkerOn({ name: active.name, place: place(active.row, active.col, w) })}${need}${temple}`;
}

/** What the legend explains, in the order of the grid's states; the Temple column's label and the secret mark follow it in the panel. */
export const LEGEND: readonly { state: IslandState | "next" }[] = [{ state: "active" }, { state: "next" }, { state: "explored" }, { state: "revealed" }, { state: "covered" }];

/** The word the legend gives a state. */
export function legendWord(state: IslandState | "next", w: Words = wordsNow()): string {
  if (state === "active") return w.imLegendActive;
  if (state === "next") return w.imLegendStaging;
  if (state === "explored") return w.imLegendExplored;
  return state === "revealed" ? w.imLegendRevealed : w.imLegendCovered;
}
/** The word over the Temple column and in the legend (dcce.island-map: the three Temple of the Deceived locations lie in the right-hand column). */
export const TEMPLE_LABEL_WORD = "Temple";
const legendWords = (w: Words): readonly string[] => [...LEGEND.map((item) => legendWord(item.state, w)), TEMPLE_LABEL_WORD, w.imSecret];

// ---- Geometry. All sizes are logical points at Medium, as the other table layouts; the panel is drawn at scale `s`. ----

export const TILE_GAP = 6;
export const PANEL_PAD = 12;
// A tile is about as wide as tall; it never gets thinner than a thumb (touch(s, 44)) or wider than this.
const TILE_MAX = 64;
// What the panel spends outside the grid and its words, from the frame and the lines it draws (type sizes in tailwind.config.js): the frame's 10 above and 8 below, the title (24) with the count of explored locations beside it on the same line,
// the scroll's 4 above the grid, and the "Temple" label over the last column (one 17 pt line).
const FRAME_V = 18;
const HEADER = 24 + 4;
const TEMPLE_LABEL_H = 17;
/** What the "Choice waiting" line under the panel takes while a choice is open (4 above, one 17 pt line). */
export const WAITING = 21;
// Beside the grid (a wide panel), the words keep this much width at least; under it they use the grid's.
const SIDE_MIN = 170;
const SIDE_GAP = 12;
const TEXT_GAP = 8;
/** The widest the map's panel is: wider than the reading frame, so the words stand beside the grid in landscape. */
export const ISLAND_WIDE = 560;
// The widest a letter of Barlow Semi Condensed gets, for counting lines (top-bar-layout.ts counts the same).
const EM = 0.55;

/** The width the map's panel takes: the reading frame's `width`, or up to ISLAND_WIDE when the screen leaves `room`. */
export function islandPanelWidth(width: number, room: number, s: number): number {
  return Math.max(width, Math.min(room, ISLAND_WIDE * s));
}

export type IslandFit = {
  tileW: number;
  tileH: number;
  gap: number;
  // The grid's width and height.
  gridW: number;
  gridH: number;
  // The words stand beside the grid (`beside`) or under it (`below`), and the width the words have.
  layout: "beside" | "below";
  textW: number;
  // The sentence is set at the label size (13 pt) instead of the body size, so a grid of six columns, which leaves the words less width, keeps them beside it without a fold on a short screen.
  compact: boolean;
  // Whether the whole panel (header, grid, words) fits its box with every tile at least a thumb in both directions; the grid is never cut, it shrinks first; when it cannot fit at thumb size `fits` is false and the panel scrolls.
  fits: boolean;
};

// The height of `chars` letters of text set `size` pt on lines `line` pt apart in a column `w` wide.
const textHeight = (chars: number, w: number, size: number, line: number, s: number): number => Math.ceil(chars / Math.max(1, Math.floor(w / (size * EM * s)))) * line * s;

// The legend's items flow in rows (a swatch, a word, a gap); the rows it takes in a column `w` wide.
function legendHeight(w: number, s: number): number {
  let rows = 1;
  let used = 0;
  for (const word of legendWords(wordsNow())) {
    const item = (12 + 4 + 10) * s + word.length * 13 * EM * s;
    if (used > 0 && used + item > w) {
      rows += 1;
      used = 0;
    }
    used += item;
  }
  return rows * 17 * s + (rows - 1) * 6 * s;
}

/**
 * The size of a tile in a panel `width` wide and at most `maxHeight` tall (screen points, less the "Choice waiting" line while a choice is open), at UI scale `s`: `cols` across (five, or six on the Nightmare map), three down, every tile at least
 * a thumb (touch(s, 44)) wide and tall, as large as the room allows. `standing` is the sentence under the marker's place, counted for the room the words need. The words stand beside the grid when the panel is wide
 * enough, else under it; the header's and the words' heights are counted from their type sizes, not guessed.
 */
export function islandFit(width: number, maxHeight: number, s: number, standing = "", cols: number = COLS): IslandFit {
  const gap = TILE_GAP * s;
  const inner = width - 2 * PANEL_PAD * s;
  const floor = touch(s, 44);
  const head = (FRAME_V + HEADER) * s;
  const label = TEMPLE_LABEL_H * s;
  const wordsHeight = (w: number): number => textHeight(standing.length, w, 15, 20, s) + TEXT_GAP * s + legendHeight(w, s);
  const compactHeight = (w: number): number => textHeight(standing.length, w, 13, 17, s) + TEXT_GAP * s + legendHeight(w, s);
  const grid = (tileW: number, tileH: number) => ({ gridW: cols * tileW + (cols - 1) * gap, gridH: ROWS * tileH + (ROWS - 1) * gap });
  const down = (spent: number): number => (maxHeight - spent - label - (ROWS - 1) * gap) / ROWS;
  // Beside the grid: the largest tile that leaves the words their room and the panel its height.
  for (let tileW = Math.min(TILE_MAX * s, (inner - (cols - 1) * gap - SIDE_GAP * s - SIDE_MIN * s) / cols); tileW >= floor; tileW -= 1) {
    const tileH = Math.min(tileW * 1.1, down(head));
    if (tileH < floor) break;
    const { gridW, gridH } = grid(tileW, tileH);
    const textW = inner - gridW - SIDE_GAP * s;
    if (Math.max(gridH + label, wordsHeight(textW)) + head <= maxHeight + 0.5) return { tileW, tileH, gap, gridW, gridH, layout: "beside", textW, compact: false, fits: true };
    // A wider grid leaves the words less width, so more lines: the sentence then takes the label size.
    if (Math.max(gridH + label, compactHeight(textW)) + head <= maxHeight + 0.5) return { tileW, tileH, gap, gridW, gridH, layout: "beside", textW, compact: true, fits: true };
  }
  // Under the grid: the words take the grid's width and the height it leaves.
  const tileW = Math.max(0, Math.min((inner - (cols - 1) * gap) / cols, TILE_MAX * s));
  // A narrow panel wraps the count of explored locations under the title: one more line.
  const spent = head + 16 * s + TEXT_GAP * s + wordsHeight(inner);
  const tileH = Math.max(0, Math.min(tileW * 1.1, down(spent)));
  const { gridW, gridH } = grid(tileW, tileH);
  const fits = tileW >= floor && tileH >= floor && gridW <= inner + 0.5 && gridH + label + spent <= maxHeight + 0.5;
  if (fits || tileW < floor) return { tileW, tileH, gap, gridW, gridH, layout: "below", textW: inner, compact: false, fits };
  // The room cannot hold the header, the grid and the words at once (Extra large on a short phone): the tiles keep their thumb size, never shrinking
  // under it, and the panel's scroll carries what does not fit, the words beside the grid when it leaves them room, else under it.
  const small = grid(floor, floor);
  const textW = inner - small.gridW - SIDE_GAP * s;
  if (textW >= SIDE_MIN * s && small.gridH + label + head <= maxHeight + 0.5) return { tileW: floor, tileH: floor, gap, gridW: small.gridW, gridH: small.gridH, layout: "beside", textW, compact: false, fits: false };
  const { gridW: floorW, gridH: floorH } = grid(tileW, floor);
  return { tileW, tileH: floor, gap, gridW: floorW, gridH: floorH, layout: "below", textW: inner, compact: false, fits: false };
}

/** The chip's mini grid: five cells across and three down, each a small square, drawn inside a 44 pt target. */
export const CHIP = { cell: 7, gap: 2, pad: 6 } as const;
export const chipWidth = (cols: number = COLS): number => cols * CHIP.cell + (cols - 1) * CHIP.gap + 2 * CHIP.pad;
export const chipHeight = (): number => ROWS * CHIP.cell + (ROWS - 1) * CHIP.gap + 2 * CHIP.pad;
