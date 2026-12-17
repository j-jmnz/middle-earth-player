// Rules: alep.middle-earth-map, alep.exploring-middle-earth (data/rules/entries.json); ledger lines 501011:A:1, 501011:B:1 (docs/scenarios/alep-standalone-scenarios/the-nine-are-abroad.md, Table).
// The Middle-earth Map of The Nine are Abroad as the table shows it: one top-bar dial, "Map", whose panel draws the ten Region cards as a grid of 3 columns by 4 rows (the Caves Map's grid): each region with its title, the group's mark,
// its resource tokens, the cards lying on it and, while the first player may travel, the regions the group may move to; under it the group's moves and the cards that lie between or beside regions. The dial counts the most tokens any region holds
// against the 3 that bring a Nazgûl. The engine decided every fact (`state.regions`, the cards' resources, `regionReach`); nothing here changes one. Empty in any other scenario. Pure, so a test reads it.
import { flagged, type ScenarioState } from "../../../rules/core/state.ts";
import { COLS, orthogonalNeighbors } from "../../../rules/families/alep-standalone/regions/map.ts";
import { regionReach } from "../../../rules/families/alep-standalone/regions/move.ts";
import { freeMoveUsed } from "../../../rules/families/alep-standalone/regions/round.ts";
import { plural } from "../../words/list.ts";
import type { DialGrid, DialList, GridCell, GridMark, TableDial } from "../dials.ts";

import { LEGEND, groupLine, mapFoot, mapLimitWords, mapNearWords, mapNote } from "./nine-words.ts";

const SCENARIO = "the-nine-are-abroad";
const STAGE_ONE = "501011";
/** The tokens that bring a Nazgûl. */
const LIMIT = 3;
export const MAP_TITLE = "The Middle-earth Map";

const live = (game: ScenarioState): boolean => game.scenarioId === SCENARIO && game.regions?.current != null;
const cardsOn = (game: ScenarioState, region: string): string[] => Object.entries(game.regions?.at ?? {}).filter(([, at]) => at === region).map(([id]) => id);

function cellOfRegion(game: ScenarioState, nameOf: (code: string) => string, id: string, row: number, col: number, reach: ReadonlySet<string>, countsDown: boolean): GridCell {
  const regions = game.regions;
  const name = nameOf(game.cards[id]?.code ?? "");
  const marks: GridMark[] = [];
  const parts: string[] = [];
  if (regions?.current === id) {
    marks.push({ kind: "here", text: "Group" });
    parts.push("the group is here");
  }
  if (reach.has(id)) {
    marks.push({ kind: "reach", text: "Move" });
    parts.push("the group may move here");
  }
  const tokens = game.cards[id]?.resources ?? 0;
  if (tokens > 0) {
    marks.push({ kind: "tokens", text: String(tokens) });
    parts.push(plural(tokens, "resource token", "resource tokens"));
  }
  if (countsDown && tokens === LIMIT - 1) {
    marks.push({ kind: "near", text: "Near" });
    parts.push("one more token brings a Nazgûl onto it");
  }
  const on = cardsOn(game, id);
  if (on.length > 0) {
    marks.push({ kind: "cards", text: String(on.length) });
    parts.push(`${on.map((card) => nameOf(game.cards[card]?.code ?? "")).join(", ")} lie${on.length === 1 ? "s" : ""} on it`);
  }
  return { id, name, marks, edges: { N: 0, E: 0, S: 0, W: 0 }, searched: false, words: [`${name}, row ${row + 1}, column ${col + 1}`, ...parts].join("; ") };
}

/** The map as the panel draws it, or null in another game. */
export function mapGrid(game: ScenarioState, nameOf: (code: string) => string): DialGrid | null {
  const countsDown = game.questStage != null && game.cards[game.questStage]?.code === STAGE_ONE;
  const regions = game.regions;
  if (!live(game) || !regions) return null;
  const reach = new Set(game.window?.kind === "travel" ? regionReach(game) : []);
  const cells = regions.cells.map((id, at): GridCell => (id ? cellOfRegion(game, nameOf, id, Math.floor(at / COLS), at % COLS, reach, countsDown) : { id: `gap-${at}`, name: "", marks: [], edges: { N: 0, E: 0, S: 0, W: 0 }, searched: false, words: "", gap: true }));
  return { cols: COLS, cells, legend: LEGEND, cellId: "map-region", noun: "region" };
}

// The headed lines under the grid: the group, the regions with tokens, the cards on the regions and the cards beside or between them.
function lists(game: ScenarioState, nameOf: (code: string) => string): DialList[] {
  const regions = game.regions;
  if (!regions?.current) return [];
  const title = (id: string): string => nameOf(game.cards[id]?.code ?? "");
  const out: DialList[] = [];
  const reach = game.window?.kind === "travel" ? regionReach(game) : [];
  out.push({ heading: "Group", lines: [groupLine(title(regions.current), reach.map(title), orthogonalNeighbors(regions, regions.current).map(title), freeMoveUsed(game), regions.easy, reach.length > 0)] });
  const tokens = regions.cells.flatMap((id) => (id && (game.cards[id]?.resources ?? 0) > 0 ? [`${title(id)}: ${plural(game.cards[id]?.resources ?? 0, "token", "tokens")}`] : []));
  if (tokens.length > 0) out.push({ heading: "Tokens", lines: tokens });
  const placed = regions.cells.flatMap((id) => (id && cardsOn(game, id).length > 0 ? [`${title(id)}: ${cardsOn(game, id).map((card) => title(card)).join(", ")}`] : []));
  const off = [
    ...Object.entries(regions.between).map(([card, [a, b]]) => `${title(card)} lies between ${title(a)} and ${title(b)}`),
    ...Object.entries(regions.beside).map(([card, side]) => `${title(card)} lies ${side.side} of ${title(side.region)}`),
  ];
  if (placed.length > 0) out.push({ heading: "Cards on regions", lines: placed });
  if (off.length > 0) out.push({ heading: "Between and beside", lines: off });
  return out;
}

/** The Map dial: the most tokens on one region against the 3 that bring a Nazgûl on stage 1, warming at 2, and the panel with the map. Empty in any other game. */
export function nineDials(game: ScenarioState, nameOf: (code: string) => string): readonly TableDial[] {
  const regions = game.regions;
  if (!live(game) || !regions) return [];
  const held = regions.cells.flatMap((id) => (id ? [{ id, tokens: game.cards[id]?.resources ?? 0 }] : []));
  const most = Math.max(0, ...held.map((region) => region.tokens));
  const top = held.filter((region) => region.tokens === most && most > 0).map((region) => nameOf(game.cards[region.id]?.code ?? ""));
  const stageOne = game.questStage != null && game.cards[game.questStage]?.code === STAGE_ONE;
  const near = stageOne && most === LIMIT - 1 ? mapNearWords(top) : null;
  const grid = mapGrid(game, nameOf);
  const note = mapNote(most, top, stageOne);
  return [
    {
      id: "map",
      testID: "nine-map",
      label: "Map",
      name: "Most tokens on a region:",
      title: MAP_TITLE,
      value: most,
      ...(stageOne ? { limit: LIMIT, warms: true as const, limitWords: mapLimitWords } : {}),
      ...(near ? { warn: { level: "near" as const, words: near } } : {}),
      note,
      ...(grid ? { grid } : {}),
      lists: [...(near ? [{ heading: "Warning", lines: [near] }] : []), { heading: "Tokens on a region", lines: [note] }, ...lists(game, nameOf)],
      ...(stageOne ? { foot: mapFoot } : {}),
      said: `${MAP_TITLE}. ${note}${flagged(game, "table", "regionMoved") ? " The free move of this round is used." : ""}`,
    },
  ];
}
