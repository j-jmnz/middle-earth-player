// The Profile's rows (read.ts): cached on the run ids, the play facts written and the catalog version, so facts that arrive after a run was written are read at the next visit.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { describe, expect, it } from "vitest";

import migrations from "../../../drizzle/migrations";
import { PLAY_FACTS_VERSION, type PlayFacts } from "../../campaign/run-facts/play-facts";
import type { RunRecord } from "../../campaign/runs";
import { rememberFacts } from "../data/run-facts";
import { writeRun } from "../data/run-store";
import { readProfileRuns } from "./read";

function openUser() {
  const sqlite = new Database(":memory:");
  for (const entry of migrations.journal.entries) {
    const key = `m${entry.idx.toString().padStart(4, "0")}` as keyof typeof migrations.migrations;
    for (const statement of migrations.migrations[key].split("--> statement-breakpoint")) if (statement.trim()) sqlite.exec(statement.trim());
  }
  return drizzle(sqlite);
}

const run = (id: string): RunRecord => ({
  id,
  kind: "standalone",
  refId: id,
  campaignId: null,
  box: "core",
  scenarioId: "a-shadow-of-the-past",
  result: "won",
  lossCause: null,
  seatCount: 1,
  heroes: [["141002"]],
  rounds: 4,
  threats: [30],
  victoryPoints: null,
  score: 100,
  reward: null,
  startedAt: 1,
  endedAt: 2,
  activeMs: 3,
  engineVersion: 6,
  backfilled: false,
  rebased: false,
  setup: null,
  play: null,
});

const facts: PlayFacts = { version: PLAY_FACTS_VERSION, bestMargin: 3, fewestCommitted: 1, destroyed: 4, byPhase: { Combat: 4 }, byAttack: 4, byTrait: { Orc: 3, Goblin: 1 }, mostInCombat: 2, mostAttackers: 3, biggestAttack: 12, endTraits: ["Spider"], defences: 5, cleanMost: 3, coveredEveryPlayer: false, explored: 2, heroesDestroyed: 0, alliesDestroyed: 1, heroesLeft: [3, 2] };

describe("readProfileRuns", () => {
  it("reads a run's play facts at the next visit after they were written, with the same runs", () => {
    const user = openUser();
    writeRun(user, run("a"));
    writeRun(user, run("b"));
    expect(readProfileRuns(user).map((one) => one.play)).toEqual([null, null]);
    // The same runs and no facts: the rows read before are returned as they were.
    const again = readProfileRuns(user);
    expect(readProfileRuns(user)).toBe(again);
    rememberFacts(user, "b", facts);
    const read = readProfileRuns(user);
    expect(read).not.toBe(again);
    expect(read.map((one) => (one.play ? "facts" : null))).toEqual([null, "facts"]);
  });
});
