// The device's side of the feats' union: which rows cross, and how rows that come in are taken (feat-merge.ts).
import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import { describe, expect, it } from "vitest";

import migrations from "../../../drizzle/migrations";
import { drizzleOf, openMemory } from "../../../test/harness/sqlite-async";
import { printedKey } from "../../campaign/achievements/judge";
import { shareableFeats, takeFeats } from "./feat-merge";
import { listFeats } from "./feat-store";
import { feats } from "./user-schema";

async function user() {
  const db = drizzleOf(openMemory());
  await migrate(db as never, migrations as never);
  return db as never as Parameters<typeof shareableFeats>[0];
}

const A = "the-road-goes-ever-on";
const B = "a-light-in-dark-places";
const C = "onward";

describe("shareableFeats", () => {
  it("lists the catalogue's feats with their dates, and leaves a printed achievement's row on the device", async () => {
    const db = await user();
    db.insert(feats).values([{ id: A, earnedAt: 100, runId: "r1" }, { id: printedKey("some-line"), earnedAt: 50, runId: null }, { id: "not-a-feat", earnedAt: 1, runId: null }]).run();
    expect(shareableFeats(db)).toEqual([{ id: A, earnedAt: 100 }]);
  });
});

describe("takeFeats", () => {
  it("adds the rows the device lacks, with no run, and keeps the ones it has", async () => {
    const db = await user();
    db.insert(feats).values({ id: A, earnedAt: 100, runId: "r1" }).run();
    expect(takeFeats(db, [{ id: A, earnedAt: 100 }, { id: B, earnedAt: 200 }])).toBe(1);
    expect(listFeats(db)).toEqual([{ id: A, earnedAt: 100, runId: "r1" }, { id: B, earnedAt: 200, runId: null }]);
  });

  it("moves a later date to the earlier one, keeps the run, and never moves a date later", async () => {
    const db = await user();
    db.insert(feats).values({ id: A, earnedAt: 500, runId: "r1" }).run();
    expect(takeFeats(db, [{ id: A, earnedAt: 300 }])).toBe(1);
    expect(takeFeats(db, [{ id: A, earnedAt: 900 }])).toBe(0);
    expect(listFeats(db)).toEqual([{ id: A, earnedAt: 300, runId: "r1" }]);
  });

  it("deletes nothing, and skips an id the catalogue lacks, a printed key and a date that is not a time", async () => {
    const db = await user();
    db.insert(feats).values({ id: C, earnedAt: 10, runId: null }).run();
    const rows = [{ id: "x", earnedAt: 5 }, { id: printedKey("y"), earnedAt: 5 }, { id: A, earnedAt: 0 }, { id: B, earnedAt: -3 }, { id: A, earnedAt: 1.5 }];
    expect(takeFeats(db, rows)).toBe(0);
    expect(takeFeats(db, [])).toBe(0);
    expect(listFeats(db).map((row) => row.id)).toEqual([C]);
  });
});
