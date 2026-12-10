// The feats table and its writes (feat-store.ts): the migration that adds it, the first award over what a device already holds, the pass after a run is written and again when its play facts land,
// and an Undo that takes a run back. No game is played: the runs are written by hand (`.claude/rules/code-standards.md`, Test cost).
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { beforeEach, describe, expect, it } from "vitest";

import migrations from "../../../drizzle/migrations";
import { quietPlay, runOf } from "../../../test/harness/feats/runs";
import { SET_GROUPS } from "../../campaign/feats/set";
import type { RunRecord } from "../../campaign/runs";
import { forgetFeatNews, getFeatNews, newFeatsOf, setFirstAward, tellFirstAward, FIRST_AWARD_LINE } from "./feat-news";
import { createSave, writeSave } from "./campaign-store";
import { awardAtLaunch, awardFeats, featsOfRun, firstAward, listFeats, listPrinted, previewFeats, printedLists, queueFeatAward, setPrintedTick, settleFirstAward } from "./feat-store";
import { flushRuns } from "./pending-runs";
import { deleteRun, writeRun } from "./run-store";
import { rememberFacts } from "./run-facts";
import { settings } from "./user-schema";
import { getToast } from "../kit/toast";

const NO_HERO = () => undefined;

function openAt(count: number = migrations.journal.entries.length) {
  const sqlite = new Database(":memory:");
  for (const entry of migrations.journal.entries.slice(0, count)) {
    const key = `m${entry.idx.toString().padStart(4, "0")}` as keyof typeof migrations.migrations;
    for (const statement of migrations.migrations[key].split("--> statement-breakpoint")) if (statement.trim()) sqlite.exec(statement.trim());
  }
  return { sqlite, db: drizzle(sqlite) };
}

const run = (id: string, over: Partial<RunRecord> = {}): RunRecord => runOf({ id, scenarioId: "a-knife-in-the-dark", ...over });
const ids = (db: ReturnType<typeof openAt>["db"]) => listFeats(db).map((row) => row.id);

beforeEach(() => {
  flushRuns();
  setFirstAward(false);
  for (const id of ["r1", "r2", "r3"]) forgetFeatNews(id);
});

describe("the feats table", () => {
  it("is added by a migration that keeps every run, and starts empty", () => {
    const { sqlite, db } = openAt(14);
    sqlite.exec("INSERT INTO runs (id, kind, ref_id, box, scenario_id, result, seat_count, heroes) VALUES ('old', 'campaign', 's', 'b', 'x', 'won', 1, '[]')");
    for (const statement of migrations.migrations.m0014.split("--> statement-breakpoint")) if (statement.trim()) sqlite.exec(statement.trim());
    expect(listFeats(db)).toEqual([]);
    expect(sqlite.prepare("SELECT id FROM runs").all()).toEqual([{ id: "old" }]);
  });
});

describe("the first award", () => {
  it("judges the runs already on the device once, writes a row for each feat with the run that earned it, and tells one line", () => {
    const { db } = openAt();
    writeRun(db, run("r1"));
    writeRun(db, run("r2", { result: "lost" }));
    expect(firstAward(db, NO_HERO, 777)).toBe(2);
    expect(listFeats(db)).toEqual([
      { id: "the-road-goes-ever-on", earnedAt: 777, runId: "r1" },
      { id: "a-light-in-dark-places", earnedAt: 777, runId: "r1" },
    ]);
    // Not told for each: no run has news, and the one line is waiting.
    expect([newFeatsOf("r1"), newFeatsOf("r2")]).toEqual([[], []]);
    expect(getFeatNews().firstAward).toBe(true);
    expect(db.select().from(settings).all()).toContainEqual({ key: "feats-first-award", value: "tell" });
    // It runs once for a device: a second launch writes nothing, and a run that came after is the write's.
    writeRun(db, run("r3"));
    expect(firstAward(db, NO_HERO, 999)).toBeNull();
    expect(listFeats(db)).toHaveLength(2);
  });

  it("tells nothing when it earns nothing, and the line is told once, naming the screen with no count", () => {
    const { db } = openAt();
    expect(firstAward(db, NO_HERO)).toBe(0);
    expect(getFeatNews().firstAward).toBe(false);
    setFirstAward(true);
    expect(tellFirstAward()).toBe(true);
    expect(getToast()?.text).toBe(FIRST_AWARD_LINE);
    expect(FIRST_AWARD_LINE).toMatch(/Feats screen/);
    expect(FIRST_AWARD_LINE).not.toMatch(/\d/);
    expect(tellFirstAward()).toBe(false);
  });

  it("keeps the line until it is told: a launch killed before a screen tells it tells it again, and the mark is written only after", () => {
    const { db } = openAt();
    writeRun(db, run("r1"));
    firstAward(db, NO_HERO, 1);
    // The process ends here. The next launch finds the rows and the mark, and arms the line again.
    setFirstAward(false);
    awardAtLaunch(db, {} as never);
    expect(getFeatNews().firstAward).toBe(true);
    expect(db.select().from(settings).all()).toContainEqual({ key: "feats-first-award", value: "tell" });
    expect(settleFirstAward(db, "on")).toBe(true);
    expect(getToast()?.text).toBe(FIRST_AWARD_LINE);
    expect(db.select().from(settings).all()).toContainEqual({ key: "feats-first-award", value: true });
    // Told once: a later launch and a later screen tell nothing.
    awardAtLaunch(db, {} as never);
    expect(getFeatNews().firstAward).toBe(false);
    expect(settleFirstAward(db, "on")).toBe(false);
  });

  it("lets the line go under Quiet and Off, and writes the mark then", () => {
    for (const setting of ["quiet", "off"] as const) {
      const { db } = openAt();
      writeRun(db, run("r1"));
      firstAward(db, NO_HERO, 1);
      expect(settleFirstAward(db, setting)).toBe(false);
      expect(getFeatNews().firstAward).toBe(false);
      expect(db.select().from(settings).all()).toContainEqual({ key: "feats-first-award", value: true });
    }
  });

  it("writes the mark true at once when the pass earns nothing", () => {
    const { db } = openAt();
    firstAward(db, NO_HERO);
    expect(db.select().from(settings).all()).toContainEqual({ key: "feats-first-award", value: true });
  });

  it("is tried again at the next launch when it fails, and leaves no mark", () => {
    const { db } = openAt();
    writeRun(db, run("r1"));
    const catalog = { select: () => ({ from: () => ({ where: () => ({ all: () => [] }) }) }) };
    awardAtLaunch(db, catalog as never);
    expect(ids(db)).toContain("a-light-in-dark-places");
    // A catalog that throws is logged, not raised.
    const other = openAt();
    writeRun(other.db, run("r1"));
    awardAtLaunch(other.db, {} as never);
    expect(listFeats(other.db)).toEqual([]);
    expect(other.db.select().from(settings).all()).toEqual([]);
  });
});

describe("what an earlier game can earn", () => {
  const fellowship = SET_GROUPS.find((group) => group.id === "fellowship-of-the-ring")?.scenarios ?? [];

  it("earns a completed campaign from its log, with no hero fallen, and not Faithful Company when a run of it is back-filled", () => {
    const { db } = openAt();
    const save = createSave(db, "fellowship-of-the-ring", 1, { now: 5 });
    writeSave(db, { ...save, log: { ...save.log, completed: [...fellowship] } });
    fellowship.forEach((scenarioId, at) => writeRun(db, run(`campaign:${save.id}:${scenarioId}:${at}`, { kind: "campaign", refId: save.id, campaignId: save.campaignId, scenarioId, backfilled: at === 2 })));
    firstAward(db, NO_HERO, 9);
    expect(ids(db)).toEqual(expect.arrayContaining(["journeys-end", "no-one-left-behind"]));
    expect(ids(db)).not.toContain("faithful-company");
    // A log's feat names the last run of its save (the one that completed it), and none for a save with no run.
    expect(listFeats(db).find((row) => row.id === "journeys-end")?.runId).toBe(`campaign:${save.id}:${fellowship[fellowship.length - 1]}:${fellowship.length - 1}`);
  });

  it("does not earn a feat that reads a play fact from a run that has none", () => {
    const { db } = openAt();
    writeRun(db, run("r1", { play: null, setup: null }));
    firstAward(db, NO_HERO, 1);
    expect(ids(db)).toEqual(["the-road-goes-ever-on", "a-light-in-dark-places"]);
  });
});

describe("a preview of a run not written yet", () => {
  it("announces the feats the run would earn, writes no row, and leaves the write to announce the same feats", () => {
    const { db } = openAt();
    const pending = run("r1");
    expect(previewFeats(db, NO_HERO, { run: pending, log: null })).toEqual(["the-road-goes-ever-on", "a-light-in-dark-places"]);
    expect(newFeatsOf("r1")).toEqual(["the-road-goes-ever-on", "a-light-in-dark-places"]);
    expect(listFeats(db)).toEqual([]);
    writeRun(db, pending);
    expect(awardFeats(db, NO_HERO, "r1")).toEqual(["the-road-goes-ever-on", "a-light-in-dark-places"]);
    expect(newFeatsOf("r1")).toEqual(["the-road-goes-ever-on", "a-light-in-dark-places"]);
    // A run that is written is the write's: a preview announces nothing for it, and nothing for a feat already held.
    expect(previewFeats(db, NO_HERO, { run: pending, log: null })).toEqual([]);
    expect(previewFeats(db, NO_HERO, { run: run("r2"), log: null })).toEqual([]);
  });
});

describe("a preview of a win that completes a campaign", () => {
  const fellowship = SET_GROUPS.find((group) => group.id === "fellowship-of-the-ring")?.scenarios ?? [];

  it("tells the feats of the campaign log as the win will write it, and none from the log as it stands", () => {
    const { db } = openAt();
    const save = createSave(db, "fellowship-of-the-ring", 1, { now: 5 });
    const earlier = fellowship.slice(0, -1);
    writeSave(db, { ...save, log: { ...save.log, completed: [...earlier] } });
    earlier.forEach((scenarioId, at) => writeRun(db, run(`campaign:${save.id}:${scenarioId}:${at}`, { kind: "campaign", refId: save.id, campaignId: save.campaignId, scenarioId })));
    const last = fellowship[fellowship.length - 1] ?? "";
    const final = run(`campaign:${save.id}:${last}:9`, { kind: "campaign", refId: save.id, campaignId: save.campaignId, scenarioId: last });
    const standing = previewFeats(db, NO_HERO, { run: final, log: save.log });
    expect(standing).not.toContain("journeys-end");
    forgetFeatNews(final.id);
    const done = previewFeats(db, NO_HERO, { run: final, log: { ...save.log, completed: [...fellowship] } });
    expect(done).toEqual(expect.arrayContaining(["journeys-end", "no-one-left-behind"]));
    expect(listFeats(db)).toEqual([]);
  });
});

describe("the write", () => {
  it("adds the rows a run earns when its deferred work is flushed, and announces them for the run", () => {
    const { db } = openAt();
    writeRun(db, run("r1"));
    queueFeatAward(db, NO_HERO, "r1");
    expect(listFeats(db)).toEqual([]);
    flushRuns();
    expect(ids(db)).toEqual(["the-road-goes-ever-on", "a-light-in-dark-places"]);
    expect(newFeatsOf("r1")).toEqual(["the-road-goes-ever-on", "a-light-in-dark-places"]);
    expect(featsOfRun(db, "r1")).toEqual(["the-road-goes-ever-on", "a-light-in-dark-places"]);
  });

  it("never changes a row: a second pass keeps the date and the run, and announces nothing again", () => {
    const { db } = openAt();
    writeRun(db, run("r1"));
    awardFeats(db, NO_HERO, "r1", 10);
    writeRun(db, run("r2"));
    expect(awardFeats(db, NO_HERO, "r2", 20)).toEqual([]);
    expect(listFeats(db).every((row) => row.earnedAt === 10 && row.runId === "r1")).toBe(true);
    expect(newFeatsOf("r2")).toEqual([]);
  });

  it("earns a feat of the play facts when they land after the run was written", () => {
    const { db } = openAt();
    writeRun(db, run("r1", { result: "lost" }));
    awardFeats(db, NO_HERO, "r1", 10);
    expect(ids(db)).toEqual(["the-road-goes-ever-on"]);
    rememberFacts(db, "r1", quietPlay({ bestMargin: 25 }));
    expect(awardFeats(db, NO_HERO, "r1", 20)).toEqual(["onward"]);
    expect(listFeats(db)).toContainEqual({ id: "onward", earnedAt: 20, runId: "r1" });
  });

  it("is a record in every Feats setting: the write reads no setting", () => {
    const { db } = openAt();
    writeRun(db, run("r1"));
    db.insert(settings).values({ key: "feats", value: "off" }).run();
    awardFeats(db, NO_HERO, "r1");
    expect(ids(db)).toContain("a-light-in-dark-places");
  });
});

describe("Undo", () => {
  it("deletes the rows that name the run it takes back, keeps the rest, and drops the run's news", () => {
    const { db } = openAt();
    writeRun(db, run("keep"));
    awardFeats(db, NO_HERO, "keep", 1);
    writeRun(db, run("undone", { result: "lost", rounds: 3 }));
    db.$client.exec("INSERT INTO feats (id, earned_at, run_id) VALUES ('from-undone', 2, 'undone'), ('from-a-log', 3, NULL)");
    awardFeats(db, NO_HERO, "undone", 4);
    deleteRun(db, "undone");
    expect(ids(db).sort()).toEqual(["a-light-in-dark-places", "from-a-log", "the-road-goes-ever-on"].sort());
    expect(listFeats(db).filter((row) => row.runId === "undone")).toEqual([]);
    expect(newFeatsOf("undone")).toEqual([]);
  });

  it("lets the game that ends again earn the feat again", () => {
    const { db } = openAt();
    writeRun(db, run("r1"));
    awardFeats(db, NO_HERO, "r1", 1);
    deleteRun(db, "r1");
    expect(listFeats(db)).toEqual([]);
    writeRun(db, run("r1"));
    expect(awardFeats(db, NO_HERO, "r1", 2)).toEqual(["the-road-goes-ever-on", "a-light-in-dark-places"]);
  });
});

describe("the printed achievements in the feats table", () => {
  const ghost = (id: string) => run(id, { scenarioId: "the-ghost-of-framsburg", play: quietPlay({ destroyedAt: { "Fram's Shade": [1, 2, 3] } }) });

  it("writes an earned line as a printed row that no feat list shows, and an Undo of its run takes it back", () => {
    const { db } = openAt();
    writeRun(db, ghost("r1"));
    awardFeats(db, NO_HERO, "r1", 5);
    expect(listPrinted(db)).toEqual([{ key: "printed:ered-mithrin.i-aint-afraid-of-no-ghost", id: "ered-mithrin.i-aint-afraid-of-no-ghost", earnedAt: 5, runId: "r1" }]);
    expect(ids(db).some((id) => id.startsWith("printed:"))).toBe(false);
    expect(featsOfRun(db, "r1").some((id) => id.startsWith("printed:"))).toBe(false);
    awardFeats(db, NO_HERO, "r1", 9);
    expect(listPrinted(db)).toHaveLength(1);
    deleteRun(db, "r1");
    expect(listPrinted(db)).toEqual([]);
  });

  it("keeps a campaign-only line for the save that earned it, so a second save earns it again", () => {
    const { db } = openAt();
    const first = createSave(db, "ered-mithrin", 1, { now: 5 });
    const second = createSave(db, "ered-mithrin", 1, { now: 6 });
    writeSave(db, { ...first, log: { ...first.log, encounterPool: { "1": 15 } } });
    awardFeats(db, NO_HERO, null, 7);
    expect(listPrinted(db).map((row) => row.key)).toEqual([`printed:ered-mithrin.memory-hoarder@${first.id}`]);
    writeSave(db, { ...second, log: { ...second.log, encounterPool: { "1": 16 } } });
    awardFeats(db, NO_HERO, null, 8);
    expect(listPrinted(db).map((row) => row.key)).toEqual([`printed:ered-mithrin.memory-hoarder@${first.id}`, `printed:ered-mithrin.memory-hoarder@${second.id}`]);
    expect(printedLists(db).earned).toEqual(new Set(["ered-mithrin.memory-hoarder"]));
  });

  it("ticks a line the app cannot decide, keeps it through an Undo, removes it only on an untick and refuses a line the app decides", () => {
    const { db } = openAt();
    writeRun(db, run("r1"));
    expect(setPrintedTick(db, NO_HERO, "ered-mithrin.slain-by-greed", true, 3)).toBe(true);
    expect(listPrinted(db)).toEqual([{ key: "printed:ered-mithrin.slain-by-greed", id: "ered-mithrin.slain-by-greed", earnedAt: 3, runId: null }]);
    expect(printedLists(db).earned.has("ered-mithrin.slain-by-greed")).toBe(true);
    deleteRun(db, "r1");
    expect(listPrinted(db)).toHaveLength(1);
    expect(setPrintedTick(db, NO_HERO, "ered-mithrin.slain-by-greed", false)).toBe(true);
    expect(listPrinted(db)).toEqual([]);
    expect(setPrintedTick(db, NO_HERO, "ered-mithrin.three-armies", true)).toBe(false);
    expect(setPrintedTick(db, NO_HERO, "ered-mithrin.not-a-line", true)).toBe(false);
    expect(listPrinted(db)).toEqual([]);
  });
});
