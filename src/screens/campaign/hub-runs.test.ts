import { describe, expect, it } from "vitest";

import type { NextStep, PathNode } from "../../campaign/path.ts";
import type { ListedStandalone } from "../../campaign/standalone.ts";
import type { Box } from "../data/campaign-data.ts";
import { comingLater, comingScenarios, nextLabel, splitRuns, standingGame } from "./hub-runs.ts";
import type { CampaignRow } from "./list.ts";

const node = (number: number, status: PathNode["status"] = "current"): PathNode => ({ id: `s${number}`, number, name: `Scenario ${number}`, status, reward: [], score: null });

describe("splitRuns", () => {
  const runs = [
    { id: "a", over: true },
    { id: "b", over: false },
    { id: "c", over: false },
    { id: "d", over: true },
  ];
  const unfinished = (run: { over: boolean }) => !run.over;

  it("takes the first unfinished run in list order as the hero and the rest of the unfinished runs after it", () => {
    const { hero, others } = splitRuns(runs, unfinished);
    expect(hero?.id).toBe("b");
    expect(others.map((run) => run.id)).toEqual(["c"]);
  });

  it("leaves a finished run out of both", () => {
    const { hero, others } = splitRuns(runs, unfinished);
    expect([hero, ...others].map((run) => run?.id)).not.toContain("a");
    expect([hero, ...others].map((run) => run?.id)).not.toContain("d");
  });

  it("has no hero and no others when every run is finished, or there are none", () => {
    expect(splitRuns(runs, () => false)).toEqual({ hero: null, others: [] });
    expect(splitRuns([], unfinished)).toEqual({ hero: null, others: [] });
  });

  it("has a hero and no others for one unfinished run", () => {
    expect(splitRuns([runs[1]!], unfinished)).toEqual({ hero: runs[1], others: [] });
  });

  it("does not change the list it reads", () => {
    const list = [...runs];
    splitRuns(list, unfinished);
    expect(list).toEqual(runs);
  });
});

describe("standingGame", () => {
  const WATCHER = "the-watcher-in-the-water";
  const game = (id: string, more: Partial<ListedStandalone>, scenarioId = WATCHER): ListedStandalone => ({
    id,
    campaignId: "dwarrowdelf",
    scenarioId,
    seatCount: 1,
    loadout: { scenarioId, difficulty: "Normal", seats: [], ringBearer: null },
    active: null,
    result: null,
    ...more,
  });
  const won = (id: string, score: number, scenarioId?: string) => game(id, { result: { outcome: "won", score: { rounds: 5, victoryPoints: 3, score } } }, scenarioId);
  const lost = (id: string) => game(id, { result: { outcome: "lost", reason: null, rounds: 2 } });
  const open = (id: string) => game(id, { active: { engineVersion: 1, dataHash: 1, world: null } });
  const dropped = (id: string) => game(id, {});

  // Every list has the newest game first, as listStandalone gives it.
  it("keeps an earlier win when a later game of the scenario was lost or dropped", () => {
    expect(standingGame([lost("b"), won("a", 88)], WATCHER)?.id).toBe("a");
    expect(standingGame([dropped("c"), lost("b"), won("a", 88)], WATCHER)?.id).toBe("a");
  });

  it("is the latest win when there are several", () => {
    expect(standingGame([lost("c"), won("b", 120), won("a", 88)], WATCHER)?.id).toBe("b");
  });

  it("is the game in progress while the latest one is open, also after a win", () => {
    expect(standingGame([open("b"), won("a", 88)], WATCHER)?.id).toBe("b");
    expect(standingGame([{ ...open("b"), needsChoice: true }, won("a", 88)], WATCHER)?.id).toBe("b");
  });

  it("is the latest game with no win, and never another scenario's game", () => {
    expect(standingGame([lost("b"), dropped("a")], WATCHER)?.id).toBe("b");
    expect(standingGame([lost("b"), won("a", 88, "the-long-dark")], WATCHER)?.id).toBe("b");
    expect(standingGame([won("a", 88, "the-long-dark")], WATCHER)).toBeUndefined();
  });
});

describe("comingScenarios", () => {
  const boxes: Box[] = [
    { id: "one", group: "cycle", name: "Box One", campaignId: "one", scenarios: ["a", "b", "c"] },
    { id: "two", group: "cycle", name: "Box Two", campaignId: "two", scenarios: ["d", "e"] },
  ];
  const nameOf = (id: string) => `Name of ${id}`;

  it("lists the unplayable scenarios in book order, captioned with their box and place", () => {
    const playable = new Set(["a", "e"]);
    expect(comingScenarios(boxes, (id) => playable.has(id), nameOf)).toEqual([
      { id: "b", name: "Name of b", caption: "Coming soon · Box One · 2", find: "Box One" },
      { id: "c", name: "Name of c", caption: "Coming soon · Box One · 3", find: "Box One" },
      { id: "d", name: "Name of d", caption: "Coming soon · Box Two · 1", find: "Box Two" },
    ]);
  });

  it("is empty when every scenario is playable", () => {
    expect(comingScenarios(boxes, () => true, nameOf)).toEqual([]);
  });
});

describe("nextLabel", () => {
  const path = [1, 2, 3, 4, 5, 6].map((n) => node(n));

  it("says Next for the scenario to begin", () => {
    const next: NextStep = { kind: "begin", node: node(3) };
    expect(nextLabel(next, path)).toBe("Next · Scenario 3 of 6");
  });

  it("says On the table for the open scenario", () => {
    const next: NextStep = { kind: "resume", node: node(3) };
    expect(nextLabel(next, path)).toBe("On the table · Scenario 3 of 6");
  });

  it("says Needs a choice for an open scenario that asks to be continued or restarted", () => {
    const next: NextStep = { kind: "resume", node: node(3), needsChoice: true };
    expect(nextLabel(next, path)).toBe("Needs a choice · Scenario 3 of 6");
  });

  it("says Coming soon for a scenario the app cannot deal yet", () => {
    const next: NextStep = { kind: "soon", node: node(7, "soon") };
    expect(nextLabel(next, [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => node(n)))).toBe("Coming soon · Scenario 7 of 9");
  });

  it("says every scenario is won when none is left", () => {
    expect(nextLabel({ kind: "finished" }, path)).toBe("Campaign won");
  });
});

describe("comingLater", () => {
  const boxes: Box[] = [
    { id: "saga-1", group: "cycle", name: "Saga One", campaignId: "one", scenarios: ["a"] },
    { id: "saga-2", group: "cycle", name: "Saga Two Expansion", campaignId: "two", scenarios: ["b", "c"] },
    { id: "loose", group: "cycle", name: "Loose", campaignId: "none", scenarios: ["d"] },
  ];
  const row = (id: string, playable: boolean, kind: CampaignRow["kind"] = "campaign", box: string | null = null): CampaignRow => ({ id, name: `Name ${id}`, scenarioCount: 3, playable, kind, box });
  const rows = [row("cycle", false, "cycle"), row("one", true), row("two", true), row("three", false, "campaign", "Saga Three Expansion"), row("later", false, "cycle")];

  it("puts a box's waiting scenarios at its campaign's place, so a saga's last scenario sits beside the next saga box", () => {
    const tiles = comingLater(boxes, rows, (id) => id === "a" || id === "b", (id) => `Scenario ${id}`);
    expect(tiles.map((tile) => tile.id)).toEqual(["cycle", "c", "three", "later", "d"]);
    expect(tiles.find((tile) => tile.id === "three")).toEqual({ id: "three", name: "Saga Three Expansion", caption: "3 scenarios \u00b7 Coming soon" });
    expect(tiles[0]?.caption).toBe("Cycle \u00b7 3 scenarios \u00b7 Coming soon");
  });

  it("lists a cycle's scenarios not built yet after its built ones, numbered on in its box's order", () => {
    const cycle: Box[] = [{ id: "cyc", group: "cycle", name: "Cycle Box", campaignId: "cyc", scenarios: ["built"], later: ["Next One", "After That"] }];
    const tiles = comingLater(cycle, [row("cyc", true, "cycle")], (id) => id === "built", (id) => id);
    expect(tiles.map((tile) => [tile.name, tile.caption])).toEqual([["Next One", "Coming soon · Cycle Box · 2"], ["After That", "Coming soon · Cycle Box · 3"]]);
  });

  it("gives a locked campaign whose box is listed one tile named by the box, not a tile for each scenario", () => {
    const listed: Box[] = [{ id: "awake", group: "cycle", name: "Awakened Campaign Expansion", campaignId: "awake", scenarios: ["x", "y", "z"] }];
    const tiles = comingLater(listed, [row("awake", false, "campaign", null), row("one", true)], () => false, (id) => `Scenario ${id}`);
    expect(tiles).toEqual([{ id: "awake", name: "Awakened Campaign Expansion", caption: "3 scenarios \u00b7 Coming soon" }]);
  });
});
