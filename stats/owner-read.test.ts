// The owner's read (owner-read.ts): the counters by kind of app and version and the games by day, with no floor, and the totals document.
import { describe, expect, it } from "vitest";

import { Ingest } from "./ingest.ts";
import { OWNER_DAYS, ownerStats } from "./owner-read.ts";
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
    expect(before.days).toEqual([{ day: day(1), games: 2, wins: 1, verified: 2 }]);
    expect(before.totals).toBeNull();
    await runTotals(kit.env.DB, now);
    expect((await ownerStats(kit.env.DB, now)).totals?.all.games).toBe(2);
  });
});
