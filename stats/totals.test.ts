// The totals document the daily job writes (docs/architecture.md, Statistics): what it holds, what the floor leaves out, verified rows and all rows apart.
import { describe, expect, it } from "vitest";

import { Ingest } from "./ingest.ts";
import { ENEMY_NAMES, FEAT_IDS, HERO_CODES, SCENARIO_IDS } from "./ids.generated.ts";
import { DEVICE_DAYS, FLOOR, TOTALS_MAX_AGE } from "./limits.ts";
import { dayOf } from "./period.ts";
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

  it("counts line-ups for each seat, and lists a scenario's line-ups played most, as the slice's list", async () => {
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

  it("gives the verified games apart from all of them, the device counts, and no account count", async () => {
    const kit = makeKit();
    const verified = await Promise.all(Array.from({ length: 10 }, (_, at) => gameRow(`v-${at}`)));
    const loose = await Promise.all(Array.from({ length: FLOOR }, (_, at) => gameRow(`u-${at}`)));
    await new Ingest({}, kit.env).ingest(verified);
    await send(kit.env, "POST", "/report", { json: { rows: loose } });
    await send(kit.env, "POST", "/signal", { json: { firstToday: true, firstThisWeek: true, firstThisMonth: true, firstEver: true, client: "web", version: "1.0.0" } });
    const totals = await totalsOf(kit);
    expect(totals.all.games).toBe(20);
    expect(totals.verified.games).toBe(10);
    expect(totals.verified.scenarios[0]?.games).toBe(10);
    expect(Object.keys(totals).sort()).toEqual(["all", "devices", "floor", "madeAt", "verified", "version"]);
    // Today's signal counts in the month and ever; the days list only whole days, so not today.
    expect(totals.devices).toEqual({ ever: 1, byClient: [{ client: "web", ever: 1 }], byMonth: [{ month: dayOf(Date.now()).slice(0, 7), devices: 1, byClient: [{ client: "web", devices: 1 }] }], byDay: [] });
    expect(JSON.stringify(totals)).not.toMatch(/account|version":"/i);
  });

  it("leaves the verified figures out when the unverified games they leave are fewer than the floor", async () => {
    const kit = makeKit();
    await new Ingest({}, kit.env).ingest(await Promise.all(Array.from({ length: 12 }, (_, at) => gameRow(`v-${at}`))));
    await send(kit.env, "POST", "/report", { json: { rows: await Promise.all(Array.from({ length: FLOOR - 1 }, (_, at) => gameRow(`u-${at}`))) } });
    const totals = await totalsOf(kit);
    expect(totals.all.games).toBe(12 + FLOOR - 1);
    expect(totals.verified).toMatchObject({ games: 0, wins: 0, scenarios: [], heroes: [], difficulties: [] });
  });

  it("leaves a verified cell out when the unverified games of the same cell are fewer than the floor", async () => {
    const kit = makeKit();
    const mine = (id: string, scenarioId: string) => gameRow(id, { scenarioId });
    await new Ingest({}, kit.env).ingest(await Promise.all([...Array.from({ length: 12 }, (_, at) => mine(`a-${at}`, scenario)), ...Array.from({ length: 12 }, (_, at) => mine(`c-${at}`, first(SCENARIO_IDS, 2)))]));
    const loose = await Promise.all([...Array.from({ length: 3 }, (_, at) => mine(`x-${at}`, scenario)), ...Array.from({ length: FLOOR }, (_, at) => mine(`y-${at}`, other))]);
    await send(kit.env, "POST", "/report", { json: { rows: loose.slice(0, 3) } });
    await send(kit.env, "POST", "/report", { json: { rows: loose.slice(3) } });
    const totals = await totalsOf(kit);
    expect(totals.all.scenarios.map((one) => [one.id, one.games])).toEqual([scenario, other, first(SCENARIO_IDS, 2)].sort().map((id) => [id, id === scenario ? 15 : id === other ? FLOOR : 12]));
    // 15 games of the first quest, 12 verified: the other 3 would show, so its verified figure is left out. The third quest has no unverified game.
    expect(totals.verified.scenarios.map((one) => one.id)).toEqual([first(SCENARIO_IDS, 2)]);
    expect(totals.verified.games).toBe(24);
  });

  it("leaves a verified day, kind or minutes figure out when the unverified games of the same cell are fewer than the floor", async () => {
    const kit = makeKit();
    // 12 verified campaign games on one day; 2 unverified campaign games on the same day and 10 unverified standalone games on another, so the month, the scenario and the slice have enough unverified games.
    const mine = await Promise.all(Array.from({ length: 12 }, (_, at) => gameRow(`v-${at}`, { day: "2026-11-02", kind: "campaign" })));
    const loose = await Promise.all([
      ...Array.from({ length: 2 }, (_, at) => gameRow(`u-${at}`, { day: "2026-11-02", kind: "campaign" })),
      ...Array.from({ length: 10 }, (_, at) => gameRow(`w-${at}`, { day: "2026-11-03", kind: "standalone", minutes: null })),
    ]);
    await new Ingest({}, kit.env).ingest(mine);
    await send(kit.env, "POST", "/report", { json: { rows: loose } });
    const totals = await totalsOf(kit);
    expect(totals.all.byDay).toEqual([{ day: "2026-11-02", games: 14 }, { day: "2026-11-03", games: 10 }]);
    expect(totals.all.kinds?.map((one) => [one.kind, one.games])).toEqual([["campaign", 14], ["standalone", 10]]);
    // Of 24 games, the 14 campaign games kept their minutes (the 10 others are enough to leave out): 12 verified and 2 not.
    expect(totals.all.scenarios[0]?.minutes?.games).toBe(14);
    expect(totals.verified.games).toBe(12);
    // 14 games of the day, of the kind and with minutes against 12 verified: the 2 others would show, so the verified figures leave them out.
    expect(totals.verified.byDay).toEqual([]);
    expect(totals.verified.kinds).toEqual([]);
    expect(totals.verified.scenarios[0]?.games).toBe(12);
    expect(totals.verified.scenarios[0]?.minutes).toBeUndefined();
  });

  it("leaves more children out until the games left out are none or at least the floor", async () => {
    const kit = makeKit();
    // 12 Normal, 11 Easy and 3 on another difficulty: the 3 are under the floor, so the scenario's 26 games less the shown 23 would name them; the smaller shown difficulty goes too.
    const levels = ["Normal", "Easy", "Nightmare"] as const;
    const rows = await Promise.all([...Array.from({ length: 12 }, (_, at) => gameRow(`n-${at}`, { difficulty: levels[0] })), ...Array.from({ length: 11 }, (_, at) => gameRow(`e-${at}`, { difficulty: levels[1] })), ...Array.from({ length: 3 }, (_, at) => gameRow(`h-${at}`, { difficulty: levels[2] }))]);
    await new Ingest({}, kit.env).ingest(rows);
    const totals = await totalsOf(kit);
    const quest = totals.all.scenarios[0];
    expect(quest?.games).toBe(26);
    expect(quest?.byDifficulty.map((one) => one.difficulty)).toEqual(["Normal"]);
    const shown = (quest?.byDifficulty ?? []).reduce((sum, one) => sum + one.games, 0);
    expect(26 - shown).toBeGreaterThanOrEqual(FLOOR);
    // The same rule for the top-level lists: the games of the small difficulty are not 26 less the shown ones.
    expect(totals.all.difficulties.map((one) => one.difficulty)).toEqual(["Normal"]);
  });

  it("leaves a hero's seat counts out when the games left out would name a small group", async () => {
    const kit = makeKit();
    const one = Array.from({ length: 12 }, (_, at) => gameRow(`o-${at}`, { heroes: [[hero(0)]] }));
    const two = Array.from({ length: 3 }, (_, at) => gameRow(`w-${at}`, { heroes: [[hero(0)], [hero(1)]], prebuilt: [false, false], threats: [1, 2] }));
    await new Ingest({}, kit.env).ingest(await Promise.all([...one, ...two]));
    const found = (await totalsOf(kit)).all.heroes.find((entry) => entry.code === hero(0));
    expect(found?.games).toBe(15);
    expect(found?.bySeats).toEqual([]);
  });

  it("counts a resignation as its own loss cause", async () => {
    const kit = makeKit();
    const rows = await Promise.all(Array.from({ length: 30 }, (_, at) => gameRow(`r-${at}`, { result: "lost", lossCause: at < 20 ? "resigned" : "quest", rounds: at < 20 ? 0 : 4 })));
    await new Ingest({}, kit.env).ingest(rows);
    expect((await totalsOf(kit)).all.scenarios[0]?.lossCauses).toEqual([{ cause: "resigned", games: 20, share: 0.67 }, { cause: "quest", games: 10, share: 0.33 }]);
  });

  it("gives the games by day within each shown month, campaign against standalone games, and the minutes of play", async () => {
    const kit = makeKit();
    // 12 games on one day, 10 on another and 3 on a third: the 3 would show as the month less the two shown days, so the smaller shown day goes too.
    const days = [...Array.from({ length: 12 }, () => "2026-11-02"), ...Array.from({ length: 10 }, () => "2026-11-03"), ...Array.from({ length: 3 }, () => "2026-11-04")];
    const rows = await Promise.all(days.map((day, at) => gameRow(`d-${at}`, { day, kind: at < 15 ? "standalone" : "campaign", minutes: (at % 7) * 5 })));
    await new Ingest({}, kit.env).ingest(rows);
    const totals = await totalsOf(kit);
    expect(totals.all.byMonth).toEqual([{ month: "2026-11", games: 25 }]);
    expect(totals.all.byDay).toEqual([{ day: "2026-11-02", games: 12 }]);
    expect(totals.all.kinds).toEqual([{ kind: "campaign", games: 10, wins: 10 }, { kind: "standalone", games: 15, wins: 15 }]);
    const played = new Map<number, number>();
    for (const row of rows) played.set(row.minutes ?? 0, (played.get(row.minutes ?? 0) ?? 0) + 1);
    expect(totals.all.scenarios[0]?.minutes).toEqual({ games: 25, ...spreadOf(played, FLOOR) });
  });

  it("lists the devices of each month and of the last whole days, in all and by kind of app", async () => {
    const kit = makeKit();
    const now = Date.now();
    const day = (back: number) => dayOf(now - back * 86_400_000);
    const count = (period: string, slot: string, app: string, n: number) => kit.db.sqlite.prepare("INSERT INTO signals (period, slot, app, version, n) VALUES (?, ?, ?, '1.0.0', ?)").run(period, slot, app, n);
    count("day", day(0), "web", 4);
    count("day", day(1), "web", 3);
    count("day", day(1), "phone", 2);
    count("day", day(DEVICE_DAYS + 1), "web", 9);
    count("month", "2026-11", "web", 7);
    count("month", "2026-11", "desktop", 1);
    count("ever", "ever", "web", 8);
    count("ever", "ever", "phone", 5);
    const devices = (await totalsOf(kit)).devices;
    expect(devices?.ever).toBe(13);
    expect(devices?.byClient).toEqual([{ client: "phone", ever: 5 }, { client: "web", ever: 8 }]);
    expect(devices?.byMonth).toEqual([{ month: "2026-11", devices: 8, byClient: [{ client: "desktop", devices: 1 }, { client: "web", devices: 7 }] }]);
    expect(devices?.byDay).toEqual([{ day: day(1), devices: 5, byClient: [{ client: "phone", devices: 2 }, { client: "web", devices: 3 }] }]);
  });

  it("may be reused for an hour, and answers 304 to a request that names its ETag", async () => {
    const kit = makeKit();
    const made = await totalsOf(kit);
    const reply = await send(kit.env, "GET", "/totals");
    expect(reply.headers.get("cache-control")).toBe(`public, max-age=${TOTALS_MAX_AGE}`);
    expect(reply.headers.get("etag")).toBe(`"${made.madeAt}"`);
    expect((await send(kit.env, "GET", "/totals", { headers: { "if-none-match": `"${made.madeAt}"` } })).status).toBe(304);
    expect((await send(kit.env, "GET", "/totals", { headers: { "if-none-match": '"1"' } })).status).toBe(200);
    // The weak form a compressing proxy sends back, a list and `*` name it too.
    for (const header of [`W/"${made.madeAt}"`, `"1", "${made.madeAt}"`, "*"]) expect((await send(kit.env, "GET", "/totals", { headers: { "if-none-match": header } })).status, header).toBe(304);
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
