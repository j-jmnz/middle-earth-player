// The play facts' replay on its schedule (play-facts.ts): after the first paint, a slice a frame, finished at once by a flush of the run queue, once for a run, and dropped for a game taken back.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import migrations from "../../../drizzle/migrations";
import { PLAY_FACTS_VERSION, type PlayFacts } from "../../campaign/run-facts/play-facts";
import type { FactsJob } from "../../campaign/run-facts/play-facts-job";
import type { RunRecord } from "../../campaign/runs";
import { factsOfRun, forgetFacts } from "../data/run-facts";
import { flushRuns, pendingRuns } from "../data/pending-runs";
import { listRuns, writeRun } from "../data/run-store";
import { factsStarted, startPlayFacts } from "./play-facts";

const FACTS: PlayFacts = { version: PLAY_FACTS_VERSION, bestMargin: 1, fewestCommitted: 1, destroyed: 0, byPhase: {}, byAttack: 0, byTrait: {}, mostInCombat: 0, mostAttackers: 0, biggestAttack: 0, endTraits: [], defences: 0, cleanMost: 0, coveredEveryPlayer: false, explored: 0, heroesDestroyed: 0, alliesDestroyed: 0, heroesLeft: [] };

const NO_HERO = () => undefined;

function openUser() {
  const sqlite = new Database(":memory:");
  for (const entry of migrations.journal.entries) {
    const key = `m${entry.idx.toString().padStart(4, "0")}` as keyof typeof migrations.migrations;
    for (const statement of migrations.migrations[key].split("--> statement-breakpoint")) if (statement.trim()) sqlite.exec(statement.trim());
  }
  return drizzle(sqlite);
}

const RUN: Omit<RunRecord, "id"> = { kind: "standalone", refId: "g", campaignId: null, box: "b", scenarioId: "s", result: "won", lossCause: null, seatCount: 1, heroes: [["1"]], rounds: 3, threats: null, victoryPoints: 0, score: 1, reward: null, startedAt: null, endedAt: null, activeMs: null, engineVersion: 1, backfilled: false, rebased: false, setup: null, play: null };

// A job that needs `slices` slices.
function job(slices: number): FactsJob & { advanced: number } {
  const state = { advanced: 0 };
  return {
    get advanced() {
      return state.advanced;
    },
    advance: (budget) => {
      state.advanced += 1;
      return budget === Infinity || state.advanced >= slices;
    },
    facts: () => (state.advanced >= slices || state.advanced > 0 ? FACTS : null),
  };
}

let frames: (() => void)[] = [];
const frame = (): void => {
  const run = frames;
  frames = [];
  for (const work of run) work();
};

beforeEach(() => {
  frames = [];
  vi.stubGlobal("requestAnimationFrame", (work: () => void) => frames.push(work));
  vi.stubGlobal("cancelAnimationFrame", () => undefined);
});

afterEach(() => {
  flushRuns();
  vi.unstubAllGlobals();
});

describe("startPlayFacts", () => {
  it("waits for the first paint, replays a slice a frame and writes the facts to the run when it is over", () => {
    const user = openUser();
    writeRun(user, { ...RUN, id: "standalone:g1" });
    const make = vi.fn(() => job(3));
    startPlayFacts(user, "standalone:g1", make, NO_HERO);
    expect(make).not.toHaveBeenCalled();
    frame();
    expect(make).not.toHaveBeenCalled();
    frame();
    expect(make).toHaveBeenCalledTimes(1);
    expect(factsOfRun("standalone:g1")).toBeNull();
    frame();
    frame();
    expect(factsOfRun("standalone:g1")).toEqual(FACTS);
    expect(listRuns(user)[0]?.play).toEqual(FACTS);
    expect(factsStarted("standalone:g1")).toBe(true);
  });

  it("is finished at once by a flush of the run queue, and the frames that follow do nothing more", () => {
    const user = openUser();
    writeRun(user, { ...RUN, id: "standalone:g2" });
    const slow = job(100);
    startPlayFacts(user, "standalone:g2", () => slow, NO_HERO);
    expect(pendingRuns()).toBe(1);
    flushRuns();
    expect(listRuns(user)[0]?.play).toEqual(FACTS);
    const advanced = slow.advanced;
    frame();
    frame();
    frame();
    expect(slow.advanced).toBe(advanced);
  });

  it("starts one replay for a run, whatever number of times a screen asks", () => {
    const user = openUser();
    const make = vi.fn(() => job(2));
    startPlayFacts(user, "standalone:g3", make, NO_HERO);
    startPlayFacts(user, "standalone:g3", make, NO_HERO);
    for (let at = 0; at < 6; at += 1) frame();
    startPlayFacts(user, "standalone:g3", make, NO_HERO);
    // The queued job of the finished replay does nothing when it is flushed.
    flushRuns();
    expect(make).toHaveBeenCalledTimes(1);
  });

  it("keeps no facts for a game that was taken back, before or during its replay", () => {
    const user = openUser();
    writeRun(user, { ...RUN, id: "standalone:g4" });
    startPlayFacts(user, "standalone:g4", () => job(3), NO_HERO);
    frame();
    frame();
    forgetFacts("standalone:g4");
    for (let at = 0; at < 6; at += 1) frame();
    expect(factsOfRun("standalone:g4")).toBeNull();
    expect(listRuns(user)[0]?.play).toBeNull();
    // The game ends again: the replay that follows is wanted.
    startPlayFacts(user, "standalone:g4", () => job(1), NO_HERO);
    for (let at = 0; at < 6; at += 1) frame();
    expect(listRuns(user)[0]?.play).toEqual(FACTS);
  });

  it("a second end after an Undo during the replay gets facts and feats", () => {
    const user = openUser();
    writeRun(user, { ...RUN, id: "standalone:g7" });
    startPlayFacts(user, "standalone:g7", () => job(5), NO_HERO);
    frame();
    frame();
    forgetFacts("standalone:g7");
    expect(factsStarted("standalone:g7")).toBe(false);
    // The second end of the game, with the same run id: a fresh replay starts while the old queued job is still in the queue.
    const make = vi.fn(() => job(2));
    startPlayFacts(user, "standalone:g7", make, NO_HERO, () => ({ run: { ...RUN, id: "standalone:g7" }, log: null }));
    expect(make).not.toHaveBeenCalled();
    flushRuns();
    expect(make).toHaveBeenCalledTimes(1);
    expect(listRuns(user)[0]?.play).toEqual(FACTS);
  });

  it("leaves the job queued when the screen goes, and a flush finishes it", () => {
    const user = openUser();
    writeRun(user, { ...RUN, id: "standalone:g5" });
    const cancel = startPlayFacts(user, "standalone:g5", () => job(100), NO_HERO);
    cancel();
    flushRuns();
    expect(listRuns(user)[0]?.play).toEqual(FACTS);
  });

  it("keeps nothing for a game with no replay", () => {
    const user = openUser();
    startPlayFacts(user, "standalone:g6", () => null, NO_HERO);
    frame();
    frame();
    expect(factsOfRun("standalone:g6")).toBeNull();
    expect(factsStarted("standalone:g6")).toBe(false);
  });
});
