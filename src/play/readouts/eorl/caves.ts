// Rules: alep.caves-map-setup, alep.caves-adjacent-connected, alep.caves-movement, alep.search-this-cave, alep.clues (data/rules/entries.json); ledger lines 304142:A:1, 304142:B:1, 304142:B:3, 304143:A:1, 304143:B:1, 304112:A:2, 304112:B:1, 304111:A:1 (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, Table).
// The pieces The Glittering Caves holds on the table: the Caves dial (undamaged caves against the one that starts stage 2) and the Caves Map its panel draws as a grid of 4 columns by 3 rows (the caves, the borders that show a path and the pairs
// that connect, each player's token and whether it has moved this round, Helm's token and side, progress, damage, the clue, Twisting Paths and the Horn), and the mark "Moved" on the chip of a player who has moved this round. The engine decided
// every fact (`caves`, the cards' progress and damage, the `movedThisRound` flag); nothing here changes one. Empty in any other scenario. Pure, so a test reads it.
import { printedOf } from "../../../rules/core/printed.ts";
import { flagged, livingSeats, type ScenarioState } from "../../../rules/core/state.ts";
import { cardsUnder, shadowCards } from "../../../rules/core/zones.ts";
import { COLS, cellOf, connected, connectedTo, distance } from "../../../rules/families/eorl/caves/map.ts";
import type { ReduceContext } from "../../../rules/interpret/interpret.ts";
import type { DialGrid, GridCell, GridEdges, GridMark, TableDial } from "../dials.ts";
import type { HandMark } from "../isengard.ts";

const SCENARIO = "the-glittering-caves";
const HELM = "304112";
const HORN = "304111";
const TWISTING = "304129";
/** The undamaged caves at which one more search starts stage 2. */
const LIMIT = 1;
export const CAVES_LABEL = "Caves";
export const CAVES_TITLE = "The Caves Map";
export const MOVED_LABEL = "Moved";

/** Whether the game is The Glittering Caves with its map laid out: every piece below is empty in any other game. */
export const live = (game: ScenarioState): boolean => game.scenarioId === SCENARIO && game.caves != null;

const plural = (count: number, one: string, many = `${one}s`): string => `${count} ${count === 1 ? one : many}`;
const place = (row: number, col: number): string => `row ${row + 1}, column ${col + 1}`;
const DIRECTIONS = [
  { edge: "N", word: "north", row: -1, col: 0 },
  { edge: "E", word: "east", row: 0, col: 1 },
  { edge: "S", word: "south", row: 1, col: 0 },
  { edge: "W", word: "west", row: 0, col: -1 },
] as const;

/** The caves without a damage token. */
export const undamagedOf = (game: ScenarioState): string[] => (game.caves?.cells ?? []).filter((id) => (game.cards[id]?.damage ?? 0) === 0);

/** Helm's side as the table says it: side A is Stalking, side B is Engaged (he is considered engaged with each player). */
const helmSide = (face: string | undefined): string => (face === "B" ? "Engaged" : "Stalking");

const helmCard = (game: ScenarioState) => Object.values(game.cards).find((card) => card.code === HELM && card.zone === "staging");

/** How far Helm's token is from the nearest player's token, in grid steps; null with no token on the map. */
export function helmDistance(game: ScenarioState): number | null {
  const caves = game.caves;
  const helm = caves?.helm;
  if (!caves || !helm) return null;
  const steps = livingSeats(game).flatMap((seat) => (caves.at[seat] ? [distance(caves, helm, caves.at[seat] ?? "")] : []));
  const known = steps.filter((step): step is number => step != null);
  return known.length > 0 ? Math.min(...known) : null;
}

const movedSeat = (game: ScenarioState, seat: number): boolean => flagged(game, `seat:${seat}`, "movedThisRound");
const whoWords = (game: ScenarioState, seat: number): string => (game.seatCount > 1 ? `Player ${seat + 1}` : "The player");

// One cave of the grid: its tile marks, its borders and what a screen reader hears of it.
function cellOfCave(game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string, id: string): GridCell {
  const caves = game.caves;
  const card = game.cards[id];
  const at = caves ? cellOf(caves, id) : null;
  const row = at?.row ?? 0;
  const col = at?.col ?? 0;
  const code = card?.code ?? "";
  const paths = printedOf(ctx.cards, code).keywords.caveEdges;
  const edges: Record<(typeof DIRECTIONS)[number]["edge"], 0 | 1 | 2> = { N: 0, E: 0, S: 0, W: 0 };
  const links: string[] = [];
  for (const way of DIRECTIONS) {
    if (!paths.includes(way.edge)) continue;
    const next = caves?.cells[(row + way.row) * COLS + col + way.col];
    const open = next != null && row + way.row >= 0 && col + way.col >= 0 && col + way.col < COLS && connected(game, ctx.cards, id, next);
    edges[way.edge] = open ? 2 : 1;
    if (open && next) links.push(nameOf(game.cards[next]?.code ?? ""));
  }
  const marks: GridMark[] = [];
  const parts: string[] = [];
  for (const seat of livingSeats(game)) {
    if (caves?.at[seat] !== id) continue;
    marks.push({ kind: "token", text: String(seat + 1), ...(movedSeat(game, seat) ? { hollow: true as const } : {}) });
    parts.push(`${game.seatCount > 1 ? `Player ${seat + 1}'s token` : "The player's token"}, ${movedSeat(game, seat) ? "has moved this round" : "has not moved this round"}`);
  }
  const helm = helmCard(game);
  if (caves?.helm === id) {
    marks.push({ kind: "helm", text: "Helm", sub: helmSide(helm?.face) });
    parts.push(`Helm Hammerhand's token, ${helmSide(helm?.face)} side`);
  }
  const progress = card?.progress ?? 0;
  if (progress > 0) {
    marks.push({ kind: "progress", text: `▲${progress}` });
    parts.push(`${progress} progress`);
  }
  const searched = (card?.damage ?? 0) > 0;
  if (searched) {
    marks.push({ kind: "searched", text: "✕" });
    parts.push("damaged, with a damage token");
  }
  const clues = cardsUnder(game, id).length;
  if (clues > 0) {
    marks.push({ kind: "clue", text: clues > 1 ? `?${clues}` : "?" });
    parts.push(plural(clues, "clue") + " under it");
  }
  if (caves?.horn === id) {
    marks.push({ kind: "horn", text: "Horn" });
    parts.push("Helm's Horn lies under it");
  }
  if (Object.values(game.cards).some((other) => other.code === TWISTING && other.zone === "attached" && other.host === id)) {
    marks.push({ kind: "attached", text: "≋" });
    parts.push("Twisting Paths is attached");
  }
  const way = DIRECTIONS.filter((one) => paths.includes(one.edge)).map((one) => one.word);
  const words = [`${nameOf(code)}, ${place(row, col)}`, ...parts, way.length > 0 ? `paths ${way.join(", ")}` : "no paths", links.length > 0 ? `connected to ${links.join(", ")}` : "connected to no cave"].join("; ");
  return { id, name: nameOf(code), marks, edges: edges as GridEdges, searched, words };
}

const LEGEND: readonly string[] = [
  "A numbered disc is a player's token: filled until that player moves, then an outline.",
  "Helm is Helm Hammerhand's token, with his side: Stalking or Engaged.",
  "▲ is progress, ✕ a damaged cave, ? a clue under the cave, ≋ Twisting Paths.",
  "A solid bridge between two caves is a path that connects them; a hollow notch on a border is a path that leads nowhere.",
];

/** The Caves Map as the panel draws it, or null in another game. */
export function cavesGrid(game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string): DialGrid | null {
  const caves = game.caves;
  if (!live(game) || !caves) return null;
  return { cols: COLS, cells: caves.cells.map((id) => cellOfCave(game, ctx, nameOf, id)), legend: LEGEND };
}

// The headed lines of the panel under the grid: the players, Helm, the clues and the Horn.
function lists(game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string): { heading: string; lines: readonly string[] }[] {
  const caves = game.caves;
  if (!caves) return [];
  const caveName = (id: string | null): string => (id ? nameOf(game.cards[id]?.code ?? "") : "no cave");
  const out: { heading: string; lines: readonly string[] }[] = [];
  out.push({
    heading: "Players",
    lines: livingSeats(game).map((seat) => {
      const here = caves.at[seat] ?? null;
      const links = here ? connectedTo(game, ctx.cards, here).length : 0;
      return `${whoWords(game, seat)} is at ${caveName(here)} (${plural(links, "connected cave")}) and ${movedSeat(game, seat) ? "has moved this round" : "has not moved this round"}`;
    }),
  });
  const helm = helmCard(game);
  const away = helmDistance(game);
  if (helm) {
    const shadows = shadowCards(helm).length;
    out.push({
      heading: "Helm",
      lines: [`Helm Hammerhand is at ${caveName(caves.helm)}, ${helmSide(helm.face)} side, ${away == null ? "with no player token on the map" : away === 0 ? "at the cave of the nearest player" : `${plural(away, "step")} from the nearest player`}.${shadows > 0 ? ` He holds ${plural(shadows, "shadow card")}.` : ""}`],
    });
  }
  const clueCards = caves.cells.reduce((sum, id) => sum + cardsUnder(game, id).length, 0);
  out.push({ heading: "Clues", lines: [`${plural(clueCards, "clue")} under caves.`, `${plural(undamagedOf(game).length, "undamaged cave")}; stage 2 starts at ${LIMIT}.`] });
  const horn = caves.horn;
  const revealed = Object.values(game.cards).some((card) => card.code === HORN && card.zone === "staging");
  if (horn || revealed) out.push({ heading: "Horn", lines: [revealed ? "Helm's Horn is revealed: player tokens cannot move." : `Helm's Horn lies facedown under ${caveName(horn)}. All players must be there before it is searched.`] });
  return out;
}

/** The Caves dial: the undamaged caves, warming at 2 (one more search starts stage 2), and the panel with the map. Empty in any other game. */
export function cavesDials(game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string): readonly TableDial[] {
  const caves = game.caves;
  if (!live(game) || !caves) return [];
  const undamaged = undamagedOf(game).length;
  const grid = cavesGrid(game, ctx, nameOf);
  const near = undamaged === LIMIT + 1 ? "One more search leaves 1 undamaged cave, and stage 2 starts." : null;
  const said = `${plural(undamaged, "undamaged cave")} of ${caves.cells.length}. Stage 2 starts at ${LIMIT}.${near ? ` ${near}` : ""}`;
  return [
    {
      id: "caves",
      testID: "caves-map",
      label: CAVES_LABEL,
      name: "Undamaged caves:",
      title: CAVES_TITLE,
      value: undamaged,
      limit: caves.cells.length,
      limitWords: `${caves.cells.length} at the start; stage 2 starts at ${LIMIT}`,
      note: said,
      ...(near ? { warn: { level: "near" as const, words: near } } : {}),
      ...(grid ? { grid } : {}),
      lists: lists(game, ctx, nameOf),
      said: `The Caves Map. ${said}`,
    },
  ];
}

/** The "Moved" mark on the chip of each player whose token has moved this round. Empty in any other game. */
export function cavesHands(game: ScenarioState): readonly HandMark[] {
  if (!live(game)) return [];
  return livingSeats(game).flatMap((seat): HandMark[] =>
    movedSeat(game, seat) ? [{ seat, label: game.seatCount > 1 ? `P${seat + 1} · ${MOVED_LABEL}` : `Threat · ${MOVED_LABEL}`, short: game.seatCount > 1 ? `P${seat + 1} ${MOVED_LABEL}` : MOVED_LABEL, note: `${whoWords(game, seat)} has moved this round: the Forgotten Shades and some shadow cards read it.` }] : [],
  );
}
