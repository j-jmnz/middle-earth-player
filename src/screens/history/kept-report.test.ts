import { describe, expect, it } from "vitest";

import type { GameReport } from "../../campaign/report";
import type { RunRecord } from "../../campaign/runs";
import { keptReport, playedLine } from "./kept-report";

const MIN = 60000;

function run(overrides: Partial<RunRecord> = {}): RunRecord {
  return {
    id: "standalone:g1",
    kind: "standalone",
    refId: "g1",
    campaignId: null,
    box: "core",
    scenarioId: "passage-through-mirkwood",
    result: "lost",
    lossCause: "Threat reached 50",
    seatCount: 2,
    heroes: [["a", "b"], ["c"]],
    rounds: 5,
    threats: [50, 41],
    victoryPoints: null,
    score: null,
    reward: null,
    startedAt: Date.UTC(2026, 9, 24, 12),
    endedAt: Date.UTC(2026, 9, 24, 12) + 50 * MIN,
    activeMs: 42 * MIN,
    engineVersion: 6,
    backfilled: false,
    rebased: false,
    setup: null,
    play: null,
    ...overrides,
  };
}

const names = (code: string) => code.toUpperCase();

describe("keptReport", () => {
  it("returns the report written with the result", () => {
    const report: GameReport = { ended: "Won in round 6.", stage: null, seats: [], victory: ["Ungoliant's Spawn (4)"], score: null, lossReason: null };
    expect(keptReport({ outcome: "won", score: { rounds: 5, victoryPoints: 4, score: 80 }, report }, run(), names)).toBe(report);
  });

  it("builds the seats, heroes and final threats from the run of an older game", () => {
    expect(keptReport({ outcome: "lost", reason: "Threat reached 50", rounds: 5 }, run(), names)).toEqual({
      ended: "Lost after 5 completed rounds.",
      stage: null,
      seats: [
        { label: "Player 1", threat: "Threat 50", heroes: [{ name: "A", words: "", destroyed: false }, { name: "B", words: "", destroyed: false }] },
        { label: "Player 2", threat: "Threat 41", heroes: [{ name: "C", words: "", destroyed: false }] },
      ],
      victory: [],
      score: null,
      lossReason: null,
    });
    // A run with no threats leaves the threat out; with no run there is nothing to show.
    expect(keptReport({ outcome: "won", score: { rounds: 1, victoryPoints: 0, score: 40 } }, run({ seatCount: 1, heroes: [["a"]], threats: null }), names)?.seats).toEqual([
      { label: "Your heroes", threat: "", heroes: [{ name: "A", words: "", destroyed: false }] },
    ]);
    expect(keptReport({ outcome: "lost", reason: null, rounds: 1 }, null, names)).toBeNull();
  });
});

describe("playedLine", () => {
  it("says the day and the playtime, and null when the run knew neither", () => {
    expect(playedLine(run())).toBe("24 Oct 2026 · played 42 min · away 8 min");
    expect(playedLine(run({ startedAt: null, endedAt: null, activeMs: null }))).toBeNull();
  });
});
