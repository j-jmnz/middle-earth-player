// What the progression screens read from user.db (progression/data.ts): the won runs, a progression's games, and when each save was written.
import Database from "better-sqlite3";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { describe, expect, it } from "vitest";

import migrations from "../../../drizzle/migrations";
import type { RunRecord } from "../../campaign/runs";
import type { StandaloneGame, StandaloneLoadout } from "../../campaign/standalone";
import { createSave } from "../data/campaign-store";
import { listWonRuns, progressionGames, saveWrittenAt } from "./data";
import { playParams } from "./play-link";
import { deleteRun, writeRun } from "../data/run-store";
import { PATH, progression } from "../../campaign/progression/test-kit";
import { progressOf } from "../../campaign/progression/judge";
import { writeStandalone } from "../data/standalone-store";

function openUser() {
  const sqlite = new Database(":memory:");
  for (const entry of migrations.journal.entries) {
    const key = `m${entry.idx.toString().padStart(4, "0")}` as keyof typeof migrations.migrations;
    for (const statement of migrations.migrations[key].split("--> statement-breakpoint")) if (statement.trim()) sqlite.exec(statement.trim());
  }
  return drizzle(sqlite);
}

function run(id: string, overrides: Partial<RunRecord> = {}): RunRecord {
  return { id, kind: "standalone", refId: id, campaignId: null, box: "mirkwood-paths", scenarioId: "passage-through-mirkwood", result: "won", lossCause: null, seatCount: 1, heroes: [["01001"]], rounds: 4, threats: [28], victoryPoints: null, score: 5, reward: null, startedAt: 1, endedAt: 2, activeMs: 1, engineVersion: 1, backfilled: false, rebased: false, setup: null, play: null, ...overrides };
}

const loadout = (progression: StandaloneLoadout["progression"] | null, heroes: string[]): StandaloneLoadout => ({ scenarioId: "passage-through-mirkwood", difficulty: "Normal", seats: [{ deckId: "d", heroes, deck: ["01013"] }], ringBearer: null, ...(progression ? { progression } : {}) });

function game(id: string, tag: StandaloneLoadout["progression"] | null, heroes: string[], result: StandaloneGame["result"] = null, seats: 1 | 2 = 1): StandaloneGame {
  return { id, campaignId: "mirkwood-paths", scenarioId: "passage-through-mirkwood", seatCount: seats, loadout: loadout(tag, heroes), active: null, result };
}

describe("the won runs the judge reads", () => {
  it("lists a win with its tag and leaves a loss out", () => {
    const user = openUser();
    const setup = { difficulty: "Normal" as const, modeCard: null, seats: [{ deckId: "d", prebuilt: false, packs: [["Core"]] }], progression: { id: "p1", step: "core-set" } };
    writeRun(user, run("won-tagged", { setup }));
    writeRun(user, run("won-plain"));
    writeRun(user, run("lost", { result: "lost" }));
    const wins = listWonRuns(user);
    expect(wins).toHaveLength(2);
    expect(wins.find((read) => read.setup?.progression)?.setup?.progression).toEqual({ id: "p1", step: "core-set" });
    expect(wins.every((read) => read.run.result === "won")).toBe(true);
  });
});

describe("a progression's games", () => {
  it("finds the open game, the last seats and heroes, and when it was dealt, of this progression only", () => {
    const user = openUser();
    writeStandalone(user, game("g-old", { id: "p1", step: "core-set" }, ["01001"], { outcome: "lost", reason: null, rounds: 3 }), 100);
    writeStandalone(user, game("g-new", { id: "p1", step: "core-set" }, ["01004", "01005"], null, 2), 300);
    writeStandalone(user, game("g-other", { id: "p2", step: "core-set" }, ["01007"]), 500);
    writeStandalone(user, game("g-plain", null, ["01010"]), 900);
    user.run(sql`UPDATE standalone_games SET active_scenario = '{"engineVersion":1,"dataHash":1}' WHERE id IN ('g-new', 'g-other')`);
    expect(progressionGames(user, "p1")).toEqual({ open: { id: "g-new", scenarioId: "passage-through-mirkwood" }, last: { seats: 2, heroes: [["01004", "01005"]] }, newest: "g-new", at: 300 });
    expect(progressionGames(user, "p3")).toEqual({ open: null, last: null, newest: null, at: 0 });
  });

  it("leaves an archived game and a game with a result out of the open one", () => {
    const user = openUser();
    writeStandalone(user, game("g-won", { id: "p1", step: "core-set" }, ["01001"], { outcome: "won", score: { rounds: 4, victoryPoints: 0, score: 5 } }), 100);
    user.run(sql`UPDATE standalone_games SET active_scenario = '{"engineVersion":1,"dataHash":1}'`);
    expect(progressionGames(user, "p1").open).toBeNull();
    writeStandalone(user, game("g-open", { id: "p1", step: "core-set" }, ["01001"]), 200);
    user.run(sql`UPDATE standalone_games SET active_scenario = '{"engineVersion":1,"dataHash":1}' WHERE id = 'g-open'`);
    expect(progressionGames(user, "p1").open?.id).toBe("g-open");
    user.run(sql`UPDATE standalone_games SET archived_at = 5 WHERE id = 'g-open'`);
    expect(progressionGames(user, "p1").open).toBeNull();
  });
});

describe("Play again on a path with Nightmare steps", () => {
  it("takes the newest game of the same kind, and on a path without them the newest game", () => {
    const user = openUser();
    const night = (id: string, at: number) => writeStandalone(user, { ...game(id, { id: "p1", step: "core-set" }, ["01001"]), loadout: { ...loadout({ id: "p1", step: "core-set" }, ["01001"]), difficulty: "Nightmare" } }, at);
    writeStandalone(user, game("g-normal", { id: "p1", step: "core-set" }, ["01001"]), 100);
    night("g-night", 200);
    const from = (path: string, options: { nightmare?: boolean; again?: boolean }) => playParams(user, progression({ path }), "passage-through-mirkwood", options).from;
    expect(from("original-nightmare", { again: true })).toBe("g-normal");
    expect(from("original-nightmare", { again: true, nightmare: true })).toBe("g-night");
    expect(from("original-nightmare", {})).toBe("g-night");
    expect(from("original", { again: true })).toBe("g-night");
  });
});

describe("when each save was written", () => {
  it("maps each open save to its time", () => {
    const user = openUser();
    const save = createSave(user, "fellowship-of-the-ring", 1);
    expect(saveWrittenAt(user).has(save.id)).toBe(true);
    expect(typeof saveWrittenAt(user).get(save.id)).toBe("number");
  });
});

describe("an Undo that takes a finished game back", () => {
  it("removes the win from the judge's reading: the progression reads the run records and nothing else", () => {
    const user = openUser();
    const setup = { difficulty: "Normal" as const, modeCard: null, seats: [{ deckId: "d", prebuilt: false, packs: [["P1"]] }], progression: { id: "p1", step: "a" } };
    writeRun(user, run("r1", { scenarioId: "a1", setup }));
    const quest = () => progressOf(progression(), PATH, listWonRuns(user)).steps.flatMap((step) => step.quests).find((one) => one.scenarioId === "a1");
    expect(quest()?.won).toBe(true);
    // The table's Undo on the outcome takes the run back (deleteRun, src/screens/data/run-store.ts): the quest reads as not won again.
    deleteRun(user, "r1");
    expect(quest()?.won).toBe(false);
    // A run written again for the same game counts once more.
    writeRun(user, run("r1", { scenarioId: "a1", setup }));
    expect(quest()?.won).toBe(true);
  });
});
