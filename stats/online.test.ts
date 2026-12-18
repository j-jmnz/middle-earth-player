// The ends of online games the room server tells (online.ts; docs/architecture.md, Statistics, Online game ends): the check refuses what is outside its lists and bounds, and the owner's read lists what was kept.
import { describe, expect, it } from "vitest";

import { Ingest } from "./ingest.ts";
import { SCENARIO_IDS } from "./ids.generated.ts";
import { readOnlineEnd } from "./online.ts";
import { ownerStats } from "./owner-read.ts";
import { dayOf, DAY_MS } from "./period.ts";
import { first, makeKit } from "./test-kit.ts";

const NOW = Date.UTC(2026, 11, 18, 12);
const end = (over: Record<string, unknown> = {}) => ({ day: dayOf(NOW), scenarioId: first(SCENARIO_IDS), difficulty: "Normal", isPublic: false, end: "lost", cause: "threat", rounds: 7, minutes: 55, ...over });

describe("readOnlineEnd", () => {
  it("takes an end whose fields are in the app's lists and bounds", () => {
    expect(readOnlineEnd(end(), NOW)).toEqual(end());
    expect(readOnlineEnd(end({ end: "abandoned", cause: null, rounds: null, minutes: null, difficulty: null }), NOW)).not.toBeNull();
  });

  it("keeps a loss's word outside the app's list as not known", () => {
    expect(readOnlineEnd(end({ cause: "boredom" }), NOW)?.cause).toBeNull();
  });

  it("refuses an unknown scenario or end, a cause without a loss, an unrounded time, a day ahead and any extra field", () => {
    for (const bad of [
      end({ scenarioId: "no-such-quest" }),
      end({ end: "drawn" }),
      end({ end: "won", cause: "threat" }),
      end({ minutes: 52 }),
      end({ day: dayOf(NOW + DAY_MS) }),
      end({ room: "AAAAAAAAAAAAAAAAAAAAAA" }),
    ])
      expect(readOnlineEnd(bad, NOW)).toBeNull();
  });
});

describe("Ingest.recordOnline", () => {
  it("stores an end that passes and lists it in the owner's read, newest first, with no room code", async () => {
    const kit = makeKit();
    const ingest = new Ingest({}, kit.env);
    expect(await ingest.recordOnline(end({ day: dayOf(Date.now() - DAY_MS) }))).toEqual({ stored: true });
    expect(await ingest.recordOnline(end({ day: dayOf(Date.now()), end: "won", cause: null, isPublic: true }))).toEqual({ stored: true });
    expect(await ingest.recordOnline(end({ end: "drawn" }))).toEqual({ stored: false });
    const read = await ownerStats(kit.env.DB, Date.now());
    expect(read.onlineTotal).toBe(2);
    expect(read.online.map((one) => [one.end, one.isPublic])).toEqual([
      ["won", true],
      ["lost", false],
    ]);
    expect(Object.keys(read.online[0] ?? {}).sort()).toEqual(["cause", "day", "difficulty", "end", "isPublic", "minutes", "rounds", "scenario"]);
  });
});
