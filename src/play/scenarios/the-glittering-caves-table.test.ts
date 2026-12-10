// Rules: alep.caves-map-setup, alep.caves-adjacent-connected, alep.caves-movement, alep.search-this-cave, rr.first-player (data/rules/entries.json); ledger lines 304142:A:1, 304142:B:1, 304143:A:1, 304112:A:2, 304112:B:1 (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, Table).
// What the table says of The Glittering Caves' pieces: the Caves dial and the Caves Map its panel draws (tiles, borders, tokens, progress, damage, clue, Helm), the "Moved" mark on a player's chip, the last move's lines for a move, a search, Helm and the Horn,
// and the choice rows of a swap and a move. The engine decided each fact; nothing here changes one.
import { describe, expect, it } from "vitest";

import type { EngineStep } from "../../rules/core/intents.ts";
import { idOf, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";
import { atTravel, takeAction } from "../../../test/harness/caves/travel-kit.ts";

import { cavesBeats } from "../readouts/eorl/caves-beats.ts";
import { cavesDials, cavesGrid, cavesHands, helmDistance } from "../readouts/eorl/caves.ts";
import { gridDialIds, scenarioDials, seatMarks } from "../readouts/scenario-dials.ts";
import { momentOf } from "../store/outcome.ts";

const ID = "the-glittering-caves";
const FORK = "304130";
const DEAD_END = "304131";
const TUNNEL = "304132";
const JEWELLED = "304133";
const CROSSROADS = "304135";
const SECRET = "304138";
const HELM = "304112";
const at = (layout: Layout = {}) => tableFromLayout(ID, { stage: "304142", phase: "Quest", caves: {}, ...layout } as Layout);
type Table = ReturnType<typeof at>;
const nameOf = (t: Table) => (code: string) => t.cards.get(code)?.name ?? code;
const dialOf = (t: Table) => cavesDials(t.state, t.ctx, nameOf(t))[0];
const cellOf = (t: Table, code: string) => cavesGrid(t.state, t.ctx, nameOf(t))?.cells.find((cell) => cell.id === idOf(t.state, code));
const cardName = (t: Table) => (id: string) => t.cards.get(t.state.cards[id]?.code ?? "")?.name ?? id;

describe("the Caves dial (304142:B:3)", () => {
  it("counts the undamaged caves against the 12 and warms at 2, where one more search starts stage 2", () => {
    const t = at({ caves: {} });
    expect(dialOf(t)).toMatchObject({ testID: "caves-map", label: "Caves", value: 12, limit: 12, limitWords: "12 at the start; stage 2 starts at 1" });
    expect(dialOf(t)?.warn).toBeUndefined();
    const two = at({ caves: { damage: ["304130", "304131", "304132", "304133", "304134", "304135", "304136", "304137", "304138", "304139"] } });
    expect(dialOf(two)).toMatchObject({ value: 2, warn: { level: "near", words: "One more search leaves 1 undamaged cave, and stage 2 starts." } });
    const one = at({ caves: { damage: ["304130", "304131", "304132", "304133", "304134", "304135", "304136", "304137", "304138", "304139", "304140"] } });
    expect(dialOf(one)).toMatchObject({ value: 1 });
    expect(dialOf(one)?.warn).toBeUndefined();
  });

  it("is empty in any other scenario and before the map is laid out", () => {
    const other = tableFromLayout("the-aldburg-plot", { stage: "301035", phase: "Quest" });
    expect(scenarioDials(other.state, other.ctx, (code) => code).some((dial) => dial.testID === "caves-map")).toBe(false);
    const bare = tableFromLayout(ID, { stage: "304142", phase: "Quest" } as Layout);
    expect(cavesDials(bare.state, bare.ctx, nameOf(bare))).toEqual([]);
    expect(scenarioDials(at().state, at().ctx, (code) => code).filter((dial) => dial.testID === "caves-map")).toHaveLength(1);
  });
});

describe("the Caves Map (304142:A:1)", () => {
  it("lays the twelve caves in 4 columns by 3 rows, row by row, each a tile of its own", () => {
    const grid = cavesGrid(at().state, at().ctx, nameOf(at()));
    expect(grid?.cols).toBe(4);
    expect(grid?.cells.map((cell) => cell.name)).toEqual(["Fork", "Dead End", "Tunnel", "Jewelled Cavern", "Vast Cave", "Crossroads", "Dark Pit", "Locked Door", "Secret Passage", "Guarded Hall", "Stairwell", "Cave Opening"]);
    expect(cellOf(at(), FORK)?.words).toContain("Fork, row 1, column 1");
    expect(cellOf(at(), CROSSROADS)?.words).toContain("Crossroads, row 2, column 2");
  });

  it("draws a bridge on a border that connects and a notch on a path that leads nowhere", () => {
    // Fork (NESW) and Dead End (W) side by side: the border they share connects; Fork's other paths lead off the map or to a cave with no path back.
    const fork = cellOf(at(), FORK);
    expect(fork?.edges).toEqual({ N: 1, E: 2, S: 2, W: 1 });
    expect(cellOf(at(), DEAD_END)?.edges).toEqual({ N: 0, E: 0, S: 0, W: 2 });
    // Tunnel (EW) lies beside Dead End, whose east border shows no path: Tunnel's west path leads nowhere.
    expect(cellOf(at(), TUNNEL)?.edges).toEqual({ N: 0, E: 2, S: 0, W: 1 });
    expect(fork?.words).toContain("connected to Dead End, Vast Cave");
  });

  it("shows a token disc for each player, an outline once the player has moved this round, and Helm's token with his side", () => {
    const t = at({ seats: 2, caves: { at: [FORK, FORK], helm: FORK, movedThisRound: [1] } });
    expect(cellOf(t, FORK)?.marks).toEqual([{ kind: "token", text: "1" }, { kind: "token", text: "2", hollow: true }, { kind: "helm", text: "Helm", sub: "Stalking" }]);
    expect(cellOf(t, FORK)?.words).toContain("Player 1's token, has not moved this round");
    expect(cellOf(t, FORK)?.words).toContain("Player 2's token, has moved this round");
    expect(cellOf(t, FORK)?.words).toContain("Helm Hammerhand's token, Stalking side");
  });

  it("shows the progress, the damage, the clue, the Horn and Twisting Paths of a cave", () => {
    const t = at({ caves: { at: [CROSSROADS], progress: { [FORK]: 3 }, damage: [DEAD_END], clues: { [TUNNEL]: "304119" }, horn: JEWELLED } });
    expect(cellOf(t, FORK)?.marks).toEqual([{ kind: "progress", text: "▲3" }]);
    expect(cellOf(t, DEAD_END)).toMatchObject({ searched: true, marks: [{ kind: "searched", text: "✕" }] });
    expect(cellOf(t, DEAD_END)?.words).toContain("damaged, with a damage token");
    expect(cavesGrid(t.state, t.ctx, nameOf(t))?.legend.join(" ")).toContain("✕ a damaged cave");
    expect(cavesGrid(t.state, t.ctx, nameOf(t))?.legend.join(" ")).not.toMatch(/searched/);
    expect(cellOf(t, TUNNEL)?.marks).toEqual([{ kind: "clue", text: "?" }]);
    expect(cellOf(t, JEWELLED)?.marks).toEqual([{ kind: "horn", text: "Horn" }]);
    expect(cellOf(t, FORK)?.searched).toBe(false);
  });
});

describe("the panel's lists (304112:A:2, 304143:A:1)", () => {
  it("names each player's cave and whether they moved, and Helm's cave, side and distance", () => {
    const t = at({ seats: 2, caves: { at: [FORK, CROSSROADS], helm: SECRET, movedThisRound: [0] }, staging: [HELM] });
    const lists = dialOf(t)?.lists ?? [];
    expect(lists.find((list) => list.heading === "Players")?.lines).toEqual(["Player 1 is at Fork (2 connected caves) and has moved this round", "Player 2 is at Crossroads (2 connected caves) and has not moved this round"]);
    expect(helmDistance(t.state)).toBe(2);
    expect(lists.find((list) => list.heading === "Helm")?.lines).toEqual(["Helm Hammerhand is at Secret Passage, Stalking side, 2 steps from the nearest player."]);
  });

  it("counts the clues under caves and says where the Horn lies", () => {
    const t = at({ caves: { at: [FORK], clues: { [TUNNEL]: "304119", [CROSSROADS]: "304120" }, horn: DEAD_END } });
    expect(dialOf(t)?.lists?.find((list) => list.heading === "Clues")?.lines[0]).toBe("2 clues under caves.");
    expect(dialOf(t)?.lists?.find((list) => list.heading === "Horn")?.lines).toEqual(["Helm's Horn lies facedown under Dead End. All players must be there before it is searched."]);
  });
});

describe("the Moved mark (304118:A:2)", () => {
  it("marks the chip of each player who moved this round", () => {
    const t = at({ seats: 2, caves: { at: [FORK, FORK], movedThisRound: [1] } });
    expect(cavesHands(t.state)).toEqual([{ seat: 1, label: "P2 · Moved", short: "P2 Moved", note: "Player 2 has moved this round: the Forgotten Shades and some shadow cards read it." }]);
    expect(seatMarks(t.state, t.ctx).find((mark) => mark.seat === 1)?.label).toBe("P2 · Moved");
    expect(cavesHands(at({ caves: {} }).state)).toEqual([]);
    // Solo, the chip has no seat to name.
    expect(cavesHands(at({ caves: { at: [FORK], movedThisRound: [0] } }).state)[0]?.short).toBe("Moved");
  });
});

describe("the last move (alep.caves-movement, alep.search-this-cave)", () => {
  const beats = (before: Table, after: Table["state"], steps: readonly EngineStep[] = []) => cavesBeats(before.state, after, cardName(before), steps);

  it("tells a move from the engine's step, with the player's number two-handed", () => {
    const t = at({ seats: 2, caves: { at: [FORK, FORK] } });
    const step = { kind: "caveMove", seat: 1, from: idOf(t.state, FORK), to: idOf(t.state, DEAD_END), cause: { effect: "x", line: "x" } } as unknown as EngineStep;
    expect(beats(t, t.state, [step])).toEqual([{ rank: 7, title: "Token moved", tone: "plain", lines: ["Player 2 moves from Fork to Dead End"] }]);
    const solo = at({ caves: { at: [FORK] } });
    const lone = { ...step, seat: 0, from: idOf(solo.state, FORK), to: idOf(solo.state, DEAD_END) } as unknown as EngineStep;
    expect(beats(solo, solo.state, [lone])[0]?.lines).toEqual(["The player moves from Fork to Dead End"]);
  });

  it("tells a damage token from the encounter deck as damage, with the caves left", () => {
    const t = at({ caves: { at: [FORK], damage: [TUNNEL] } });
    const id = idOf(t.state, DEAD_END);
    const after = { ...t.state, cards: { ...t.state.cards, [id]: { ...t.state.cards[id]!, damage: 1 } } };
    expect(beats(t, after)).toEqual([{ rank: 7, title: "Cave damaged", tone: "good", lines: ["Dead End takes a damage token. 10 undamaged caves left"] }]);
  });

  it("tells a search of a real Travel Action: the cave searched, its clue, the cave the corner names and the caves left", () => {
    const start = atTravel({ caves: { at: ["304134"], progress: { "304134": 8 }, clues: { "304134": "304119" } } } as never);
    const run = takeAction(start, "304134");
    const lines = cavesBeats(start.run.state, run.state, cardName({ state: run.state, cards: start.made.cards } as never), run.steps).find((beat) => beat.title === "Cave searched")?.lines ?? [];
    expect(lines[0]).toBe("Vast Cave is searched: its clue, Forgotten Shade, is revealed");
    expect(lines.at(-1)).toMatch(/^\d+ undamaged caves? left$/);
    expect(lines.some((line) => line.startsWith("Its corner names ") && line.endsWith(", which takes a damage token"))).toBe(true);
  });

  it("tells Helm's move and flip, the Horn found and two caves swapping places", () => {
    const t = at({ caves: { at: [FORK], helm: SECRET }, staging: [HELM] });
    const helm = idOf(t.state, HELM);
    const moved = { ...t.state, caves: { ...t.state.caves!, helm: idOf(t.state, CROSSROADS) } };
    expect(beats(t, moved)).toEqual([{ rank: 7, title: "Helm moves", tone: "bad", lines: ["Helm Hammerhand moves from Secret Passage to Crossroads"] }]);
    const flipped = { ...t.state, cards: { ...t.state.cards, [helm]: { ...t.state.cards[helm]!, face: "B" as const } } };
    expect(beats(t, flipped)[0]).toEqual({ rank: 7, title: "Helm flips", tone: "bad", lines: ["Helm Hammerhand flips to his Engaged side"] });
    const horned = { ...t.state, caves: { ...t.state.caves!, horn: idOf(t.state, DEAD_END) } };
    expect(beats(t, horned)[0]?.lines[0]).toBe("Helm's Horn is attached facedown to Dead End. All players must be there before it is searched");
    const cells = [...t.state.caves!.cells];
    [cells[0], cells[1]] = [cells[1]!, cells[0]!];
    expect(beats(t, { ...t.state, caves: { ...t.state.caves!, cells } })).toEqual([{ rank: 7, title: "Caves swap", tone: "plain", lines: ["Dead End and Fork swap places"] }]);
    expect(cavesBeats(t.state, t.state, cardName(t), [])).toEqual([]);
  });

  it("gives the last move's banner the move of a real Travel Action, Secret Passage's move up to 2 caves away", () => {
    const start = atTravel({ caves: { at: [SECRET], helm: "304141", progress: { [SECRET]: 6 }, clues: { [SECRET]: "304119" } } } as never);
    const run = takeAction(start, SECRET, ["move", FORK]);
    const moment = momentOf(start.run.state, run.state, run.steps, { card: (id: string) => cardName({ state: run.state, cards: start.made.cards } as never)(id) });
    expect(moment?.lines.map((line) => line.text)).toContain("The player moves from Secret Passage to Fork");
    expect(moment?.title).toBeDefined();
  });
});

describe("the grid ids of the dial panel (code-standards.md, Rendering the table and screens)", () => {
  it("says which dial draws a grid, and keeps the answer for a game so a store change that leaves it the same works nothing out", () => {
    const t = at();
    const first = gridDialIds(t.state, t.ctx, nameOf(t));
    expect([...first]).toEqual(["caves"]);
    expect(gridDialIds(t.state, t.ctx, nameOf(t))).toBe(first);
    const other = tableFromLayout("the-aldburg-plot", { stage: "301035", phase: "Quest" });
    expect(gridDialIds(other.state, other.ctx, (code) => code).size).toBe(0);
  });
});
