// Sending a signed-out player's games (queue.ts, rows.ts, data/run-reports.ts): the waiting rows, the rows built from user.db, the flush's outcomes, and that a run gives the same row here as on the account server's path.
import Database from "better-sqlite3";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { beforeEach, describe, expect, it } from "vitest";

import { gameRows } from "../../../accounts/save-games";
import { buildUserDb, reportKeyOf, type RunInput } from "../../../accounts/user-db-kit";
import { DIFFICULTIES, ENEMY_NAMES, FEAT_IDS, HERO_CODES, SCENARIO_IDS } from "../../../stats/ids.generated";
import { MAX_BATCH } from "../../../stats/limits";
import { readRow } from "../../../stats/report-schema";
import { runHash } from "../../../stats/run-hash";
import { dropWaiting, queueHeldRuns, queueRunReport, wantReports, waitingRuns } from "../data/run-reports";
import { deleteRun, listRunRows, writeRun } from "../data/run-store";
import { runReports, runs } from "../data/user-schema";
import { flushDue, flushReports, type FlushIo } from "./queue";
import { EMPTY_RECORD } from "./record";
import { REPORT_INTERVAL_MS, REPORT_SETTLE_MS } from "./timing";

const first = (ids: ReadonlySet<string>, at = 0): string => [...ids][at] ?? "";
const NOW = Date.UTC(2026, 11, 14, 12);
const ENDED = Date.UTC(2026, 11, 14, 9);
const setup = { difficulty: DIFFICULTIES[0], modeCard: null, seats: [{ deckId: "private-deck-id", prebuilt: false, packs: [["Core Set"]] }] };
const play = { version: 3, heroesDestroyed: 1, destroyedAt: { [first(ENEMY_NAMES)]: [3, 5] }, questSizes: [2] };
const run = (id: string, over: Partial<RunInput> = {}): RunInput => ({ id, scenarioId: first(SCENARIO_IDS), heroes: [[first(HERO_CODES, 0), first(HERO_CODES, 1)]], setup, play, endedAt: ENDED, ...over });

function open(runs: RunInput[], feats: { id: string; runId: string | null }[] = []) {
  const sqlite = new Database(Buffer.from(buildUserDb({ runs, feats })));
  return { sqlite, user: drizzle(sqlite) };
}

type Rows = readonly unknown[];
function io(over: Partial<FlushIo> & { sent?: Rows[] } = {}): FlushIo & { sent: Rows[] } {
  const sent: Rows[] = over.sent ?? [];
  return { record: () => ({ ...EMPTY_RECORD, reports: true }), signedIn: async () => false, now: () => NOW, send: async (rows) => (sent.push(rows), "ok"), ...over, sent };
}

beforeEach(() => wantReports(false));

describe("queueing a run", () => {
  it("queues nothing until the module wants reports, and never a back-filled run", () => {
    const { user } = open([run("a")]);
    queueRunReport(user, "a", false);
    expect(waitingRuns(user)).toEqual([]);
    wantReports(true);
    queueRunReport(user, "a", true);
    expect(waitingRuns(user)).toEqual([]);
    queueRunReport(user, "a", false);
    queueRunReport(user, "a", false);
    expect(waitingRuns(user)).toEqual(["a"]);
  });

  it("queues the finished games the device holds when the switch goes on, once each, with no back-filled run or run without a setup", () => {
    const { user } = open([run("a"), run("b", { backfilled: true }), run("c", { setup: null }), run("d")]);
    expect(queueHeldRuns(user)).toBe(2);
    expect(queueHeldRuns(user)).toBe(0);
    expect(waitingRuns(user)).toEqual(["a", "d"]);
  });

  it("releases the report of a run an Undo takes back, waiting or accepted, and queues the game again under the same key when it finishes again", async () => {
    const { user } = open([run("a"), run("b")]);
    queueHeldRuns(user);
    const first = io();
    await flushReports(user, first);
    const [a, b] = (first.sent[0] ?? []) as Record<string, unknown>[];
    expect(a?.["run"]).not.toBe(b?.["run"]);
    // "a" was accepted; the Undo takes it back and the row keeps its key, not a waiting report of the run.
    const record = listRunRows(user).find((one) => one.id === "a");
    deleteRun(user, "a");
    expect(user.select().from(runReports).all().find((row) => row.runId === "a")).toMatchObject({ acceptedAt: null, droppedAt: null, reportKey: reportKeyOf("a") });
    await flushReports(user, io());
    expect(queueHeldRuns(user)).toBe(0);
    // The game finishes again under the same id: it takes its key back and waits as a new report.
    writeRun(user, record!);
    expect(user.select({ key: runs.reportKey }).from(runs).where(eq(runs.id, "a")).get()?.key).toBe(reportKeyOf("a"));
    expect(waitingRuns(user)).toEqual(["a"]);
    wantReports(true);
    queueRunReport(user, "a", false);
    const again = io();
    await flushReports(user, again);
    expect(again.sent).toHaveLength(1);
    expect((again.sent[0] as Record<string, unknown>[])[0]?.["run"]).toBe(a?.["run"]);
  });

  it("releases a run that was never sent the same way, and a run that never had a report leaves no row to send", async () => {
    const { user } = open([run("a")]);
    queueHeldRuns(user);
    deleteRun(user, "a");
    expect(user.select().from(runReports).all()).toHaveLength(1);
    wantReports(true);
    queueRunReport(user, "c", false);
    deleteRun(user, "c");
    // "c" is not a run the device holds: it has no key, so nothing is kept.
    expect(user.select().from(runReports).all().map((row) => row.runId)).toEqual(["a"]);
  });

  it("drops the waiting rows when asked, and leaves the accepted ones", async () => {
    const { user } = open([run("a"), run("b")]);
    queueHeldRuns(user);
    await flushReports(user, io());
    wantReports(true);
    queueRunReport(user, "z", false);
    dropWaiting(user);
    expect(user.select().from(runReports).all()).toHaveLength(2);
  });
});

describe("the flush", () => {
  it("sends the waiting games in one batch, and marks them accepted so none goes twice", async () => {
    const { user } = open([run("a"), run("b", { result: "lost", lossCause: "Player 1's threat reached 50." })]);
    queueHeldRuns(user);
    const one = io();
    expect(await flushReports(user, one)).toBe("sent");
    expect(one.sent).toHaveLength(1);
    expect(one.sent[0]).toHaveLength(2);
    expect(user.select().from(runReports).all().every((row) => row.acceptedAt === NOW)).toBe(true);
    expect(await flushReports(user, one)).toBe("empty");
    expect(one.sent).toHaveLength(1);
  });

  it("sends at most MAX_BATCH rows in a request, and every game in one flush", async () => {
    const many = Array.from({ length: MAX_BATCH + 3 }, (_, at) => run(`run-${at}`));
    const { user } = open(many);
    queueHeldRuns(user);
    const one = io();
    await flushReports(user, one);
    expect(one.sent.map((rows) => rows.length)).toEqual([MAX_BATCH, 3]);
  });

  it("sends a row the server's check accepts, with no deck, no save id and nothing but the shared fields", async () => {
    const { user } = open([run("a")], [{ id: first(FEAT_IDS), runId: "a" }, { id: first(FEAT_IDS, 1), runId: null }]);
    queueHeldRuns(user);
    const one = io();
    await flushReports(user, one);
    const row = one.sent[0]?.[0] as Record<string, unknown>;
    expect(readRow(row, NOW)).not.toBeNull();
    expect(row["feats"]).toEqual([first(FEAT_IDS)]);
    expect(JSON.stringify(row)).not.toMatch(/private-deck-id|Core Set|a note/);
    expect(row["run"]).toMatch(/^[0-9a-f]{64}$/);
    // The key is the hash of the run's random report key, not of its id.
    expect(row["run"]).toBe(await runHash(reportKeyOf("a")));
    expect(row["run"]).not.toBe(await runHash("a"));
  });

  it("gives the same row for a run as the account server's path does for the same save", async () => {
    const runs = [run("a"), run("b", { result: "lost", lossCause: "Player 1's threat reached 50.", play: null, activeMs: 12 * 60_000 })];
    const feats = [{ id: first(FEAT_IDS), runId: "a" }];
    const bytes = buildUserDb({ runs, feats });
    const server = await gameRows(bytes);
    const sqlite = new Database(Buffer.from(bytes));
    const user = drizzle(sqlite);
    // The second run has no play facts and ended long ago, so it is settled.
    queueHeldRuns(user);
    const one = io({ now: () => ENDED + REPORT_SETTLE_MS * 2 });
    await flushReports(user, one);
    const app = (one.sent[0] ?? []) as Record<string, unknown>[];
    const byRun = (rows: Record<string, unknown>[]) => new Map(rows.map((row) => [row["run"], row]));
    expect(app).toHaveLength(2);
    expect(byRun(app)).toEqual(byRun(server));
  });

  it("holds a game whose play facts are not worked out yet, and sends it once it is old enough", async () => {
    const { user } = open([run("a", { play: null, endedAt: NOW - 1000 })]);
    queueHeldRuns(user);
    const one = io();
    expect(await flushReports(user, one)).toBe("sent");
    expect(one.sent).toEqual([]);
    expect(waitingRuns(user)).toEqual(["a"]);
    await flushReports(user, io({ sent: one.sent, now: () => NOW + REPORT_SETTLE_MS }));
    expect(one.sent).toHaveLength(1);
  });

  it("drops a run that gives no row, so it is not asked about again", async () => {
    const { user } = open([run("a", { heroes: [["not-a-hero-of-the-app"]] }), run("b"), run("c", { reportKey: null })]);
    queueHeldRuns(user);
    const one = io();
    await flushReports(user, one);
    expect(one.sent[0]).toHaveLength(1);
    // The run that gives no row stays marked dropped, so the next launch does not queue it again.
    const rows = user.select().from(runReports).all();
    expect(rows.filter((row) => row.droppedAt !== null).map((row) => row.runId).sort()).toEqual(["a", "c"]);
    expect(rows.filter((row) => row.acceptedAt !== null).map((row) => row.runId)).toEqual(["b"]);
    expect(waitingRuns(user)).toEqual([]);
    expect(queueHeldRuns(user)).toBe(0);
    expect(await flushReports(user, io())).toBe("empty");
  });

  it("leaves the games waiting when the request fails, and drops them when the server refuses the batch", async () => {
    const { user } = open([run("a")]);
    queueHeldRuns(user);
    expect(await flushReports(user, io({ send: async () => "failed" }))).toBe("failed");
    expect(waitingRuns(user)).toEqual(["a"]);
    await flushReports(user, io({ send: async () => "refused" }));
    expect(waitingRuns(user)).toEqual([]);
    // A refused game is marked and kept: it is not queued again.
    expect(queueHeldRuns(user)).toBe(0);
    expect(user.select().from(runReports).all()).toMatchObject([{ runId: "a", acceptedAt: null }]);
  });

  it("sends nothing and empties the queue with the switch off, or signed in", async () => {
    const { user } = open([run("a")]);
    queueHeldRuns(user);
    const off = io({ record: () => EMPTY_RECORD });
    expect(await flushReports(user, off)).toBe("off");
    expect(waitingRuns(user)).toEqual([]);
    queueHeldRuns(user);
    const signedIn = io({ signedIn: async () => true });
    expect(await flushReports(user, signedIn)).toBe("signed-in");
    expect(signedIn.sent).toEqual([]);
    expect(waitingRuns(user)).toEqual([]);
  });

  it("forgets the rows of runs a restore removed", async () => {
    const { user } = open([run("a")]);
    queueHeldRuns(user);
    user.run(`delete from runs`);
    expect(await flushReports(user, io())).toBe("empty");
    expect(user.select().from(runReports).all()).toEqual([]);
  });
});

describe("flushDue", () => {
  it("is due with no flush yet and after the interval", () => {
    expect(flushDue(null, 5)).toBe(true);
    expect(flushDue(1000, 1000 + REPORT_INTERVAL_MS - 1)).toBe(false);
    expect(flushDue(1000, 1000 + REPORT_INTERVAL_MS)).toBe(true);
  });
});
