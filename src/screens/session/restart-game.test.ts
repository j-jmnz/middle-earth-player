// Rules: brief, Rules engine (a lost scenario). Restart resigns the game on its own store and deals it again with the same loadout: one resigned run, then the new
// deal (restart-game.ts). The guards are the order of the writes (a refused deal writes nothing, a kill after any write leaves one game and one run at most) and the
// store's own dispatch (a later pause never writes the old game over the new one).
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, describe, expect, it, vi } from "vitest";

import prebuilt from "../../../data/decks/prebuilt.json";
import migrations from "../../../drizzle/migrations";
import { galadrielIntent } from "../../../test/scenarios/the-mirror-of-galadriel/game.ts";
import { temporaryCatalog } from "../../../test/harness/temp-catalog.ts";
import { prefillMirrorLogs, storedMirrorLog } from "../../campaign/alep-standalone/mirror-log.ts";
import { fixtureSave, fixtureStandalone } from "../../campaign/fixtures.ts";
import type { Save } from "../../campaign/save.ts";
import { campaignRunId, standaloneRunId } from "../../campaign/runs.ts";
import { judgedRun, progressOf, questOf, stepOfWin } from "../../campaign/progression/judge.ts";
import { pathFor } from "../../campaign/progression/paths.ts";
import { contextOf } from "../../campaign/session.ts";
import { CATALOG_VERSION } from "../../catalog/version.ts";
import { readSave, writeSave } from "../data/campaign-store.ts";
import { listRuns } from "../data/run-store.ts";
import { listMirrorResults } from "../data/mirror-results.ts";
import { listStandalone, readStandalone, writeStandalone } from "../data/standalone-store.ts";
import { dealGuard } from "./choice.ts";
import { restartOpenSave, restartOpenStandalone, type Restarted } from "./restart-game.ts";
import { openStandalone, settleStandalone, standaloneStore } from "./standalone-open.ts";
import { openTable, sessionStore } from "./table-open.ts";

const catalog = drizzle(new Database(temporaryCatalog(), { readonly: true }));

function migrated() {
  const sqlite = new Database(":memory:");
  for (const entry of migrations.journal.entries) {
    const key = `m${entry.idx.toString().padStart(4, "0")}` as keyof typeof migrations.migrations;
    for (const statement of migrations.migrations[key].split("--> statement-breakpoint")) if (statement.trim()) sqlite.exec(statement.trim());
  }
  return sqlite;
}

// A campaign game some moves in, not over, open on its table.
function campaign(at: number = 12) {
  const sqlite = migrated();
  const user = drizzle(sqlite);
  writeSave(user, fixtureSave("lost", "s1", CATALOG_VERSION, at));
  const session = openTable(catalog, user, "s1");
  if (!session.ok) throw new Error("fixture did not open");
  const table = sessionStore(session, user);
  return { sqlite, user, session, table };
}

// A standalone game, open on its table.
function standalone(at: number = 12, fixture: "carrock-lost" | "deadmarshes-won" = "carrock-lost", tag?: { id: string; step: string }) {
  const sqlite = migrated();
  const user = drizzle(sqlite);
  const game = fixtureStandalone(fixture, "g1", CATALOG_VERSION, at);
  writeStandalone(user, tag && game.loadout ? { ...game, loadout: { ...game.loadout, progression: tag } } : game, 5);
  const session = openStandalone(catalog, user, "g1");
  if (!session.ok) throw new Error("fixture did not open");
  const table = standaloneStore(session, user);
  return { sqlite, user, session, table };
}

function done(restarted: Restarted): Extract<Restarted, { ok: true }> {
  if (!restarted.ok) throw new Error(restarted.message);
  return restarted;
}

const runIdOf = (save: Save) => campaignRunId(save.id, save.loadout!.scenarioId, save.active!.seed, save.active!.startedAt);
const changes = (sqlite: ReturnType<typeof migrated>) => (sqlite.prepare("select total_changes() as n").get() as { n: number }).n;

afterEach(() => vi.useRealTimers());

describe("Restart from the table", () => {
  it("a campaign restart writes one resigned run and a new deal on the same save, with the log as it was", () => {
    const { user, session, table } = campaign();
    expect(table.store.getState().game.lost).toBe(false);
    const before = readSave(user, "s1")!;
    const restarted = done(restartOpenSave(user, session, table));
    expect(restarted.id).toBe("s1");
    expect(restarted.facts.runId).toBe(runIdOf(before));
    expect(listRuns(user)).toMatchObject([{ id: runIdOf(before), kind: "campaign", refId: "s1", result: "lost", lossCause: "The players resigned" }]);
    const after = readSave(user, "s1")!;
    expect(after.log).toEqual(before.log);
    expect(after.loadout).toEqual({ ...before.loadout, engine: after.loadout!.engine });
    expect(after.active!.intents).toEqual([]);
    expect(after.active!.ended).toBeUndefined();
    expect(runIdOf(after)).not.toBe(runIdOf(before));
    const again = openTable(catalog, user, "s1");
    expect(again.ok && again.game.lost).toBe(false);
    expect(again.ok && again.history).toEqual([]);
    // The replay of the resigned game for its run's facts builds.
    expect(restarted.facts.job()).not.toBeNull();
  });

  it("a standalone restart leaves the old game lost with its run and opens a new row with the same loadout", () => {
    const { user, session, table } = standalone();
    const before = readStandalone(user, "g1")!.game;
    const restarted = done(restartOpenStandalone(user, session, table));
    expect(restarted.id).not.toBe("g1");
    expect(restarted.facts.runId).toBe(standaloneRunId("g1"));
    expect(readStandalone(user, "g1")!.game).toMatchObject({ active: null, result: { outcome: "lost", reason: "The players resigned" } });
    expect(listRuns(user)).toMatchObject([{ id: standaloneRunId("g1"), result: "lost", lossCause: "The players resigned" }]);
    const dealt = readStandalone(user, restarted.id)!.game;
    expect(dealt).toMatchObject({ scenarioId: before.scenarioId, seatCount: before.seatCount, loadout: before.loadout, result: null });
    expect(dealt.active!.intents).toEqual([]);
    expect(listStandalone(user)).toHaveLength(2);
    const again = openStandalone(catalog, user, restarted.id);
    expect(again.ok && again.game.lost).toBe(false);
    expect(restarted.facts.job()).not.toBeNull();
  });

  it("a second restart writes a second run", () => {
    const { user, session, table } = campaign();
    done(restartOpenSave(user, session, table));
    const next = openTable(catalog, user, "s1");
    if (!next.ok) throw new Error("the new deal did not open");
    // With no move made it is a loss all the same, as a resign is.
    done(restartOpenSave(user, next, sessionStore(next, user)));
    expect(listRuns(user)).toHaveLength(2);

    const game = standalone();
    const first = done(restartOpenStandalone(game.user, game.session, game.table));
    const dealt = openStandalone(catalog, game.user, first.id);
    if (!dealt.ok) throw new Error("the new game did not open");
    done(restartOpenStandalone(game.user, dealt, standaloneStore(dealt, game.user)));
    expect(listRuns(game.user).map((run) => run.refId).sort()).toEqual(["g1", first.id].sort());
  });

  it("a refused deal writes nothing and the game goes on", () => {
    const campaigned = campaign();
    const standing = standalone();
    const { loadout } = campaigned.table.save();
    // A loadout the briefing refuses, and one the deal cannot read at all.
    const refused = [
      { ...campaigned.table, save: () => ({ ...campaigned.table.save(), loadout: { ...loadout!, seats: [] } }) },
      { ...campaigned.table, save: () => ({ ...campaigned.table.save(), loadout: { ...loadout!, seats: null as never } }) },
    ];
    for (const table of refused) {
      const count = changes(campaigned.sqlite);
      const answer = restartOpenSave(campaigned.user, campaigned.session, table);
      expect(answer).toMatchObject({ ok: false, message: expect.stringMatching(/./) });
      expect(changes(campaigned.sqlite)).toBe(count);
      expect(table.store.getState().game.lost).toBe(false);
    }
    const count = changes(standing.sqlite);
    const game = standing.table.game();
    expect(restartOpenStandalone(standing.user, standing.session, { ...standing.table, game: () => ({ ...game, loadout: { ...game.loadout!, seats: game.loadout!.seats.map((seat) => ({ ...seat, heroes: [] })) } }) })).toMatchObject({ ok: false });
    expect(changes(standing.sqlite)).toBe(count);
    expect(standing.table.store.getState().game.lost).toBe(false);
  });

  it("a pause after the restart does not write the old game back", () => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    const { user, session, table } = campaign();
    table.clock.resume();
    vi.setSystemTime(1_005_000);
    done(restartOpenSave(user, session, table));
    const dealt = readSave(user, "s1");
    vi.setSystemTime(1_009_000);
    table.clock.pause();
    expect(readSave(user, "s1")).toEqual(dealt);

    const game = standalone();
    game.table.clock.resume();
    vi.setSystemTime(1_020_000);
    done(restartOpenStandalone(game.user, game.session, game.table));
    const row = readStandalone(game.user, "g1")!.game;
    vi.setSystemTime(1_030_000);
    game.table.clock.pause();
    expect(readStandalone(game.user, "g1")!.game).toEqual(row);
  });

  it("the played time goes to the resigned run and the new game starts at none", () => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    const { user, session, table } = campaign();
    const held = table.save().active!.activeMs ?? 0;
    table.clock.resume();
    vi.setSystemTime(1_007_000);
    done(restartOpenSave(user, session, table));
    expect(listRuns(user)).toMatchObject([{ activeMs: held + 7000 }]);
    expect(readSave(user, "s1")!.active!.activeMs ?? 0).toBe(0);
  });

  it("a campaign kill after each write leaves one run at most and a game that opens", () => {
    for (let writes = 0; writes < 20; writes += 1) {
      const { sqlite, user, session, table } = campaign();
      const before = readSave(user, "s1")!;
      killAfter(sqlite, writes);
      const finished = survives(() => done(restartOpenSave(user, session, table)));
      const again = relaunched(sqlite);
      expect(listRuns(again).length, `after ${writes} writes`).toBeLessThanOrEqual(1);
      const opened = openTable(catalog, again, "s1");
      if (!opened.ok) throw new Error(`no game after ${writes} writes: ${opened.reason}`);
      const moves = opened.save.active!.intents.length;
      // The old game as it was, the resigned game (its run written here or on the Defeat screen, once), or the new deal with its run behind it.
      if (opened.game.lost) expect(opened.save.active!.seed).toBe(before.active!.seed);
      else if (moves === 0) expect(listRuns(again)).toHaveLength(1);
      else expect([moves, listRuns(again).length]).toEqual([before.active!.intents.length, 0]);
      if (finished) {
        expect(writes).toBeGreaterThan(2);
        return;
      }
    }
    expect.fail("the restart never ran to its end");
  });

  it("a standalone kill after each write leaves one run at most and a game that opens", () => {
    for (let writes = 0; writes < 20; writes += 1) {
      const { sqlite, user, session, table } = standalone();
      killAfter(sqlite, writes);
      const finished = survives(() => done(restartOpenStandalone(user, session, table)));
      const again = relaunched(sqlite);
      const runs = listRuns(again);
      expect(runs.length, `after ${writes} writes`).toBeLessThanOrEqual(1);
      const old = readStandalone(again, "g1")!.game;
      // A result is never without its run.
      if (old.result) expect(runs).toHaveLength(1);
      for (const row of listStandalone(again)) {
        if (readStandalone(again, row.id)!.game.active) expect(openStandalone(catalog, again, row.id).ok, `${row.id} after ${writes} writes`).toBe(true);
      }
      if (finished) {
        expect(writes).toBeGreaterThan(2);
        expect(listStandalone(again)).toHaveLength(2);
        return;
      }
    }
    expect.fail("the restart never ran to its end");
  });

  it("a progression game keeps its tag", () => {
    const tag = { id: "p1", step: "core-set" };
    const { user, session, table } = standalone(12, "carrock-lost", tag);
    const restarted = done(restartOpenStandalone(user, session, table));
    expect(readStandalone(user, restarted.id)!.game.loadout?.progression).toEqual(tag);
    expect(listRuns(user)).toMatchObject([{ setup: { progression: tag } }]);
  });

  it("the Defeat screen's Undo writes nothing over the new deal", () => {
    const { user, session, table } = campaign(Number.POSITIVE_INFINITY);
    const guard = dealGuard();
    done(restartOpenSave(user, session, table));
    guard.dealt();
    const dealt = readSave(user, "s1");
    guard.write(() => table.store.getState().undo());
    expect(readSave(user, "s1")).toEqual(dealt);
    // Unguarded, it would have put the old game back.
    table.store.getState().undo();
    expect(readSave(user, "s1")).not.toEqual(dealt);
  });

  it("a Nightmare step's game restarts at Nightmare with its tag, and a win of it counts for that step", () => {
    const path = pathFor({ mirkwoodFirst: false, nightmare: true });
    const step = stepOfWin(path.steps, "conflict-at-the-carrock", "Nightmare")!;
    const tag = { id: "p1", step: step.id };
    const sqlite = migrated();
    const user = drizzle(sqlite);
    const game = fixtureStandalone("carrock-lost", "g1", CATALOG_VERSION, 0);
    // Two Core Set decks, which the pool of any step holds; they are under 50 cards, so the casual minimum.
    const seats = prebuilt.filter((deck) => deck.id === "core-leadership" || deck.id === "core-tactics").map((deck) => ({ deckId: deck.id, heroes: deck.heroes, deck: deck.cards.flatMap(({ code, count }) => Array<string>(count).fill(code)), minimum: 30 }));
    writeStandalone(user, { ...game, seatCount: 2, loadout: { ...game.loadout!, seats, difficulty: "Nightmare", progression: tag } }, 5);
    const session = openStandalone(catalog, user, "g1");
    if (!session.ok) throw new Error("the Nightmare deal did not open");
    const restarted = done(restartOpenStandalone(user, session, standaloneStore(session, user)));
    expect(readStandalone(user, restarted.id)!.game.loadout).toMatchObject({ difficulty: "Nightmare", progression: tag });
    // The new game's own run, as a win of it would be written.
    const next = openStandalone(catalog, user, restarted.id);
    if (!next.ok) throw new Error("the new game did not open");
    done(restartOpenStandalone(user, next, standaloneStore(next, user)));
    const run = listRuns(user).find((row) => row.refId === restarted.id)!;
    const progression = { id: "p1", name: "Progression", path: path.id, sagas: false, cards: "pack" as const, start: step.id, skipped: [], deckList: "" };
    const progress = progressOf(progression, path, [judgedRun({ ...run, result: "won" })]);
    expect(questOf(progress, "conflict-at-the-carrock", true)).toMatchObject({ won: true, win: { difficulty: "Nightmare" } });
    expect(questOf(progress, "conflict-at-the-carrock", false)?.won).toBe(false);
  });

  it("a lost game restarts with no second run", () => {
    // The move that lost the campaign game wrote its run on the table.
    const { user, session, table } = campaign(Number.POSITIVE_INFINITY);
    const last = table.store.getState().history.at(-1)!;
    table.store.getState().undo();
    expect(table.store.getState().dispatch(last.intent)).toBe(true);
    const [run] = listRuns(user);
    done(restartOpenSave(user, session, table));
    expect(listRuns(user)).toEqual([run]);
    expect(readSave(user, "s1")!.active!.intents).toEqual([]);

    const game = standalone(Number.POSITIVE_INFINITY);
    expect(game.table.store.getState().game.lost).toBe(true);
    done(restartOpenStandalone(game.user, game.session, game.table));
    expect(listRuns(game.user)).toHaveLength(1);
    expect(readStandalone(game.user, "g1")!.game.result).toMatchObject({ outcome: "lost" });
  });

  it("a won game is not restarted", () => {
    const { sqlite, user, session, table } = standalone(Number.POSITIVE_INFINITY, "deadmarshes-won");
    const count = changes(sqlite);
    expect(restartOpenStandalone(user, session, table)).toMatchObject({ ok: false });
    expect(changes(sqlite)).toBe(count);
  });
});

// Every write of a game or a run after the first `writes` fails, as if the app had been killed there.
function killAfter(sqlite: ReturnType<typeof migrated>, writes: number): void {
  sqlite.exec(`CREATE TABLE kill (n integer); INSERT INTO kill VALUES (${writes})`);
  for (const table of ["saves", "standalone_games", "runs"]) {
    for (const verb of ["INSERT", "UPDATE"]) {
      sqlite.exec(`CREATE TRIGGER kill_${table}_${verb} BEFORE ${verb} ON ${table} BEGIN SELECT RAISE(ABORT, 'killed') FROM kill WHERE n <= 0; UPDATE kill SET n = n - 1; END`);
    }
  }
}

// Whether `work` ran to its end with no write refused.
function survives(work: () => void): boolean {
  try {
    work();
    return true;
  } catch {
    return false;
  }
}

// The database as the next launch finds it, on a new handle with no session cache.
function relaunched(sqlite: ReturnType<typeof migrated>) {
  const copy = new Database(sqlite.serialize());
  for (const { name } of copy.prepare("select name from sqlite_master where type = 'trigger' and name like 'kill_%'").all() as { name: string }[]) copy.exec(`DROP TRIGGER ${name}`);
  return drizzle(copy);
}

// The Mirror of Galadriel some moves in, its Villain chosen, with the log each seat was dealt and the one it holds after an earn.
function mirrorGame(seatCount: 1 | 2, dealtLogs: readonly string[][], held: readonly string[][]) {
  const sqlite = migrated();
  const user = drizzle(sqlite);
  const game = fixtureStandalone("galadriel-lost", "g1", CATALOG_VERSION, 0);
  const seats = game.loadout!.seats.slice(0, seatCount).map((seat, at) => ({ ...seat, mirrorLog: undefined, ...storedMirrorLog({ "505043": dealtLogs[at] ?? [] }) }));
  writeStandalone(user, { ...game, seatCount, loadout: { ...game.loadout!, seats }, active: { ...game.active!, intents: [] } }, 5);
  const session = openStandalone(catalog, user, "g1");
  if (!session.ok) throw new Error("the deal did not open");
  const table = standaloneStore(session, user);
  playToVillain(session, table);
  const state = table.store.getState().game;
  expect(state.mirror?.log).toEqual(seats.map((seat) => seat.mirrorLog?.["505043"] ?? []));
  table.store.setState({ game: { ...state, mirror: { ...state.mirror!, log: held } } });
  return { user, session, table };
}

// Plays the opening until the first player has chosen the Villain, which is when each seat's log is read.
function playToVillain(session: Extract<ReturnType<typeof openStandalone>, { ok: true }>, table: ReturnType<typeof standaloneStore>): void {
  const memory = new Set<string>();
  for (let moves = 0; moves < 60; moves += 1) {
    const state = table.store.getState().game;
    if (state.mirror?.modules.villain) return;
    expect(table.store.getState().dispatch(galadrielIntent(state, contextOf(session.world), memory))).toBe(true);
  }
  expect.fail("no Villain was chosen");
}

describe("Restart and the Mirror log", () => {
  it.each([
    { seatCount: 1 as const, dealtLogs: [["505009"]], held: [["505009", "505010"]] },
    { seatCount: 2 as const, dealtLogs: [["505009"], []], held: [["505009"], ["505010"]] },
  ])("deals the log as the resigned game leaves it ($seatCount seats), and the next briefing keeps the boon", ({ seatCount, dealtLogs, held }) => {
    const { user, session, table } = mirrorGame(seatCount, dealtLogs, held);
    const restarted = done(restartOpenStandalone(user, session, table));
    expect(readStandalone(user, restarted.id)!.game.loadout!.seats.map((seat) => seat.mirrorLog?.["505043"])).toEqual(held);
    // The new game ends too: its own log is the newest, and it still holds the boon.
    const next = openStandalone(catalog, user, restarted.id);
    if (!next.ok) throw new Error("the new game did not open");
    const dealt = standaloneStore(next, user);
    playToVillain(next, dealt);
    expect(dealt.store.getState().dispatch({ type: "Resign" })).toBe(true);
    settleStandalone(user, { ...next, stamp: null, stored: dealt.game(), game: dealt.store.getState().game, destroyedHeroes: dealt.store.getState().destroyedHeroes });
    expect(readStandalone(user, restarted.id)!.game.result?.mirror?.log).toEqual(held);
    expect(prefillMirrorLogs(listMirrorResults(user), seatCount).map((logs) => logs["505043"])).toEqual(held);
  });
});
