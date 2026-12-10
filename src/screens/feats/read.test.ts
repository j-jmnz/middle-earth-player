// What the Feats screen reads (read.ts): the rows are the earned ones after the queued award is flushed, and the cached judgement never outlives a change in a run's facts.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { beforeEach, describe, expect, it } from "vitest";

import migrations from "../../../drizzle/migrations";
import { quietPlay, runOf } from "../../../test/harness/feats/runs";
import { queueFeatAward } from "../data/feat-store";
import { flushRuns } from "../data/pending-runs";
import { writeRun } from "../data/run-store";
import { forgetJudgement, judgementKey, readFeats } from "./read";

const NO_HERO = () => undefined;
const NO_CATALOG = { select: () => ({ from: () => ({ where: () => ({ all: () => [] }) }) }) };

function open() {
  const sqlite = new Database(":memory:");
  for (const entry of migrations.journal.entries) {
    const key = `m${entry.idx.toString().padStart(4, "0")}` as keyof typeof migrations.migrations;
    for (const statement of migrations.migrations[key].split("--> statement-breakpoint")) if (statement.trim()) sqlite.exec(statement.trim());
  }
  return drizzle(sqlite);
}

beforeEach(() => {
  flushRuns();
  forgetJudgement();
});

describe("what the Feats screen reads", () => {
  it("shows the feats of a run whose award is still queued", () => {
    const db = open();
    writeRun(db, runOf({ id: "r1", scenarioId: "a-knife-in-the-dark" }));
    queueFeatAward(db, NO_HERO, "r1");
    const data = readFeats(NO_CATALOG as never, db);
    expect(data.order).toEqual(expect.arrayContaining(["the-road-goes-ever-on", "a-light-in-dark-places"]));
    expect(data.earned.get("a-light-in-dark-places")?.runId).toBe("r1");
  });
});

describe("the judgement's cache key", () => {
  it("changes when a run with the same id has other facts or another result, as after an Undo and a second loss", () => {
    const first = runOf({ id: "r1", result: "lost", play: quietPlay({ destroyed: 2 }) });
    const second = runOf({ id: "r1", result: "lost", play: quietPlay({ destroyed: 9 }) });
    expect(judgementKey([first], [])).not.toBe(judgementKey([second], []));
    expect(judgementKey([first], [])).toBe(judgementKey([{ ...first }], []));
    expect(judgementKey([first], [])).not.toBe(judgementKey([{ ...first, result: "won" }], []));
  });
});
