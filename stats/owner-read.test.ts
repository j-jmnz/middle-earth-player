// The owner's read (owner-read.ts): the counters by kind of app and version and the newest games, with no floor, and the totals document.
import { describe, expect, it } from "vitest";

import { Ingest } from "./ingest.ts";
import { ENEMY_NAMES, FEAT_IDS, HERO_CODES, SCENARIO_IDS } from "./ids.generated.ts";
import { OWNER_DAYS, OWNER_GAMES, ownerStats } from "./owner-read.ts";
import { dayOf, DAY_MS } from "./period.ts";
import { runTotals } from "./totals-job.ts";
import { gameRow, makeKit } from "./test-kit.ts";

describe("ownerStats", () => {
  it("lists every counter of the recent days with its kind of app and version, the games of each day under the floor too, and the totals", async () => {
    const kit = makeKit();
    const now = Date.now();
    const day = (back: number) => dayOf(now - back * DAY_MS);
    const count = (period: string, slot: string, app: string, n: number) => kit.db.sqlite.prepare("INSERT INTO signals (period, slot, app, version, n) VALUES (?, ?, ?, '1.4.0', ?)").run(period, slot, app, n);
    count("day", day(1), "phone", 3);
    count("day", day(OWNER_DAYS + 2), "phone", 9);
    count("ever", "ever", "desktop", 4);
    await new Ingest({}, kit.env).ingest(await Promise.all([gameRow("a", { day: day(1) }), gameRow("b", { day: day(1), result: "lost", lossCause: "resigned" })]));
    const before = await ownerStats(kit.env.DB, now);
    expect(before.counters).toEqual([
      { period: "day", slot: day(1), app: "phone", version: "1.4.0", n: 3 },
      { period: "ever", slot: "ever", app: "desktop", version: "1.4.0", n: 4 },
    ]);
    // Two games: under the floor, and listed all the same.
    expect(before.gamesTotal).toBe(2);
    expect(before.games.map((game) => game.result).sort()).toEqual(["lost", "won"]);
    expect(before.totals).toBeNull();
    await runTotals(kit.env.DB, now);
    expect((await ownerStats(kit.env.DB, now)).totals?.all.games).toBe(2);
  });

  it("gives each game's fields, both seats, the enemies and feats, newest first, and no run hash", async () => {
    const kit = makeKit();
    const now = Date.now();
    const [scenario] = [...SCENARIO_IDS];
    const heroes = [...HERO_CODES];
    const enemies = [...ENEMY_NAMES];
    const feats = [...FEAT_IDS];
    const older = await gameRow("older", { day: dayOf(now - 3 * DAY_MS) });
    const newer = await gameRow("newer", {
      day: dayOf(now - DAY_MS),
      kind: "campaign",
      heroes: [[heroes[0], heroes[1]], [heroes[2]]],
      prebuilt: [true, false],
      threats: [41, 29],
      result: "lost",
      lossCause: "threat",
      minutes: null,
      score: null,
      enemiesDestroyed: { [enemies[0]]: 3, [enemies[1]]: 1 },
      feats: [feats[0], feats[1]],
    });
    await new Ingest({}, kit.env).ingest([older, newer]);
    const read = await ownerStats(kit.env.DB, now);
    expect(read.games).toHaveLength(2);
    expect(read.games[1].day).toBe(older.day);
    const game = read.games[0];
    expect(game).toMatchObject({ day: newer.day, scenario, kind: "campaign", seats: 2, decks: "mixed", result: "lost", lossCause: "threat", threats: [41, 29], minutes: null, score: null, verified: true });
    expect(game.lineups).toEqual([[heroes[0], heroes[1]].sort().join(","), heroes[2]]);
    expect(game.enemies.sort()).toEqual([[enemies[0], 3], [enemies[1], 1]].sort());
    expect(game.feats.sort()).toEqual([feats[0], feats[1]].sort());
    expect(JSON.stringify(read)).not.toContain(newer.run);
    expect(OWNER_GAMES).toBeGreaterThan(0);
  });
});
