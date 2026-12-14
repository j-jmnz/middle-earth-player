// The totals document the daily job writes (docs/architecture.md, Statistics): what it holds, what the floor leaves out, verified rows and all rows apart.
import { describe, expect, it } from "vitest";

import { Ingest } from "./ingest.ts";
import { ENEMY_NAMES, FEAT_IDS, HERO_CODES, SCENARIO_IDS } from "./ids.generated.ts";
import { FLOOR } from "./limits.ts";
import { percentile, spreadOf } from "./quartiles.ts";
import { runTotals } from "./totals-job.ts";
import type { Totals } from "./totals-types.ts";
import { first, gameRow, makeKit, send } from "./test-kit.ts";

const scenario = first(SCENARIO_IDS);
const other = first(SCENARIO_IDS, 1);
const hero = (at: number) => first(HERO_CODES, at);

async function totalsOf(kit: ReturnType<typeof makeKit>): Promise<Totals> {
  await runTotals(kit.env.DB, Date.now());
  const reply = await send(kit.env, "GET", "/totals");
  expect(reply.status).toBe(200);
  return reply.json as Totals;
}

describe("GET /totals", () => {
  it("is not ready before the daily job has run", async () => {
    const reply = await send(makeKit().env, "GET", "/totals");
    expect(reply.status).toBe(503);
    expect(reply.at("error")).toBe("not_ready");
  });

  it("leaves a cell under the floor out and shows it at the floor", async () => {
    const kit = makeKit();
    const rows = await Promise.all(Array.from({ length: FLOOR - 1 }, (_, at) => gameRow(`a-${at}`, { rounds: 5 + (at % 3), result: at < 4 ? "won" : "lost", lossCause: at < 4 ? null : "threat" })));
    await new Ingest({}, kit.env).ingest(rows);
    const below = await totalsOf(kit);
    expect(below.all.games).toBe(FLOOR - 1);
    for (const list of [below.all.scenarios, below.all.heroes, below.all.lineups, below.all.byMonth, below.all.bySeats, below.all.difficulties, below.all.decks]) expect(list).toEqual([]);
    // A feat's count is under no floor: it points to no hero, quest or line-up.
    expect(below.all.feats).toEqual([{ id: first(FEAT_IDS), games: FLOOR - 1 }]);
    await new Ingest({}, kit.env).ingest([await gameRow("a-last", { rounds: 6, result: "won" })]);
    const at = await totalsOf(kit);
    expect(at.floor).toBe(FLOOR);
    expect(at.all.scenarios).toHaveLength(1);
    expect(at.all.scenarios[0]).toMatchObject({ id: scenario, games: FLOOR, wins: 5 });
    expect(at.all.heroes.map((one) => one.code)).toContain(hero(0));
    expect(at.all.feats).toEqual([{ id: first(FEAT_IDS), games: FLOOR }]);
    expect(at.all.bySeats).toEqual([{ seats: 1, games: FLOOR }]);
    expect(at.all.decks).toEqual([{ decks: "own", games: FLOOR, wins: 5 }]);
  });

  it("works out the scenario's rounds, loss causes, end threat, heroes destroyed and enemies", async () => {
    const kit = makeKit();
    const rows = await Promise.all(
      Array.from({ length: 20 }, (_, at) =>
        gameRow(`s-${at}`, {
          result: at < 12 ? "won" : "lost",
          lossCause: at < 12 ? null : at < 18 ? "threat" : "heroes",
          rounds: at < 12 ? at + 1 : 20 + at,
          threats: [30 + (at % 5)],
          heroesDestroyed: at % 2,
          enemiesDestroyed: { [first(ENEMY_NAMES, at % 2)]: 1 + (at % 2) },
          difficulty: at < 10 ? "Normal" : "Easy",
        }),
      ),
    );
    await new Ingest({}, kit.env).ingest(rows);
    const totals = await totalsOf(kit);
    const quest = totals.all.scenarios[0];
    expect(quest?.rounds.won).toEqual({ q1: 3, median: 6, q3: 9 });
    // Eight games were lost, under the floor of ten: no spread of their rounds and no loss cause is shown.
    expect(quest?.rounds.lost).toBeUndefined();
    expect(quest?.lossCauses).toEqual([]);
    expect(quest?.endThreat).toBe(32);
    expect(quest?.heroesDestroyed).toEqual({ games: 20, average: 0.5 });
    expect(quest?.enemies).toEqual([
      { name: first(ENEMY_NAMES, 1), destroyed: 20, games: 10 },
      { name: first(ENEMY_NAMES, 0), destroyed: 10, games: 10 },
    ]);
    expect(quest?.byDifficulty.map((one) => [one.difficulty, one.games, one.wins])).toEqual([["Easy", 10, 2], ["Normal", 10, 10]]);
    expect(totals.all.difficulties.map((one) => one.difficulty)).toEqual(["Easy", "Normal"]);
  });

  it("shares each loss cause out of the lost games that name one", async () => {
    const kit = makeKit();
    const rows = await Promise.all(Array.from({ length: 30 }, (_, at) => gameRow(`l-${at}`, { result: "lost", lossCause: at < 20 ? "threat" : "heroes", rounds: 10 })));
    await new Ingest({}, kit.env).ingest(rows);
    const quest = (await totalsOf(kit)).all.scenarios[0];
    expect(quest?.lossCauses).toEqual([{ cause: "threat", games: 20, share: 0.67 }, { cause: "heroes", games: 10, share: 0.33 }]);
    expect(quest?.rounds.lost).toEqual({ q1: 10, median: 10, q3: 10 });
    expect(quest?.rounds.won).toBeUndefined();
  });

  it("counts line-ups for each seat, and names the line-ups that win most in a scenario", async () => {
    const kit = makeKit();
    const rows = await Promise.all([
      ...Array.from({ length: 12 }, (_, at) => gameRow(`p-${at}`, { heroes: [[hero(0), hero(1)]], result: "won" })),
      ...Array.from({ length: 12 }, (_, at) => gameRow(`q-${at}`, { heroes: [[hero(2), hero(3)]], result: at < 3 ? "won" : "lost", lossCause: at < 3 ? null : "threat" })),
      ...Array.from({ length: 10 }, (_, at) => gameRow(`t-${at}`, { scenarioId: other, heroes: [[hero(4)], [hero(5)]], prebuilt: [true, true], threats: [1, 2], result: "won" })),
    ]);
    await new Ingest({}, kit.env).ingest(rows);
    const totals = await totalsOf(kit);
    expect(totals.all.lineups.map((one) => [one.lineup, one.games])).toEqual([[`${hero(0)},${hero(1)}`.split(",").sort().join(","), 12], [[hero(2), hero(3)].sort().join(","), 12], [hero(4), 10], [hero(5), 10]].sort((a, b) => Number(b[1]) - Number(a[1]) || String(a[0]).localeCompare(String(b[0]))));
    expect(totals.all.scenarios.find((one) => one.id === scenario)?.lineups.map((one) => one.wins)).toEqual([12, 3]);
    expect(totals.all.bySeats).toEqual([{ seats: 1, games: 24 }, { seats: 2, games: 10 }]);
    expect(totals.all.decks.map((one) => one.decks)).toEqual(["own", "prebuilt"]);
    expect(totals.all.heroes.find((one) => one.code === hero(4))?.bySeats).toEqual([{ seats: 2, games: 10, wins: 10 }]);
  });

  it("gives the verified games apart from all of them, and holds no device or account count", async () => {
    const kit = makeKit();
    const verified = await Promise.all(Array.from({ length: 10 }, (_, at) => gameRow(`v-${at}`)));
    const loose = await Promise.all(Array.from({ length: 5 }, (_, at) => gameRow(`u-${at}`)));
    await new Ingest({}, kit.env).ingest(verified);
    await send(kit.env, "POST", "/report", { json: { rows: loose } });
    await send(kit.env, "POST", "/signal", { json: { firstToday: true, firstThisWeek: true, firstThisMonth: true, firstEver: true, client: "web", version: "1.0.0" } });
    const totals = await totalsOf(kit);
    expect(totals.all.games).toBe(15);
    expect(totals.verified.games).toBe(10);
    expect(totals.verified.scenarios[0]?.games).toBe(10);
    expect(Object.keys(totals).sort()).toEqual(["all", "floor", "madeAt", "verified", "version"]);
    expect(JSON.stringify(totals)).not.toMatch(/device|account|signal|\"ever\"/i);
  });

  it("replaces the document each run", async () => {
    const kit = makeKit();
    await totalsOf(kit);
    await new Ingest({}, kit.env).ingest(await Promise.all(Array.from({ length: 10 }, (_, at) => gameRow(`n-${at}`))));
    expect((await totalsOf(kit)).all.games).toBe(10);
    expect(kit.db.rows("SELECT * FROM totals")).toHaveLength(1);
  });
});

describe("quartiles", () => {
  it("takes the nearest rank of a histogram and none under the floor", () => {
    const histogram = new Map([[1, 4], [2, 4], [3, 4], [4, 4]]);
    expect(percentile(histogram, 0.5)).toBe(2);
    expect(spreadOf(histogram, 16)).toEqual({ q1: 1, median: 2, q3: 3 });
    expect(spreadOf(histogram, 17)).toBeUndefined();
    expect(percentile(new Map(), 0.5)).toBeNull();
  });
});
