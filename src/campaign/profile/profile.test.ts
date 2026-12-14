import { describe, expect, it } from "vitest";

import { monthOf, profileOf, type ProfileRun } from "./profile.ts";

const run = (over: Partial<ProfileRun> & { id: string }): ProfileRun => ({
  scenarioId: "passage-through-mirkwood",
  result: "won",
  seatCount: 1,
  heroes: [["a", "b", "c"]],
  rounds: 5,
  score: 40,
  startedAt: null,
  endedAt: Date.UTC(2026, 2, 5),
  activeMs: 3_600_000,
  lossCause: null,
  threats: null,
  setup: null,
  play: null,
  ...over,
});
const sphereOf = (code: string) => ({ a: "spirit", b: "spirit", c: "lore", d: "tactics" })[code] ?? null;

describe("profileOf", () => {
  it("is empty for no run", () => {
    const profile = profileOf([]);
    expect(profile.total).toEqual({ games: 0, wins: 0, rate: null, activeMs: 0 });
    expect(profile.byScenario).toEqual([]);
    expect(profile.byMonth).toEqual([]);
  });

  it("counts games, wins and the rate in all", () => {
    const profile = profileOf([run({ id: "1" }), run({ id: "2", result: "lost", score: null }), run({ id: "3" })], sphereOf);
    expect(profile.total).toMatchObject({ games: 3, wins: 2, activeMs: 3 * 3_600_000 });
    expect(profile.total.rate).toBeCloseTo(2 / 3);
  });

  it("works out rounds, time and the best score for each scenario", () => {
    const profile = profileOf([run({ id: "1", rounds: 4, score: 50 }), run({ id: "2", rounds: 6, score: 30 }), run({ id: "3", result: "lost", rounds: 8, score: 10 }), run({ id: "4", scenarioId: "x" })]);
    expect(profile.byScenario.map((s) => s.scenarioId)).toEqual(["passage-through-mirkwood", "x"]);
    expect(profile.byScenario[0]).toMatchObject({ games: 3, wins: 2, averageRounds: 6, bestScore: 30, activeMs: 3 * 3_600_000 });
  });

  it("counts a hero and a sphere once for a run and by seat count", () => {
    const profile = profileOf([run({ id: "1", seatCount: 2, heroes: [["a", "b"], ["a", "d"]] }), run({ id: "2", result: "lost" })], sphereOf);
    expect(profile.byHero.find((h) => h.code === "a")).toMatchObject({ games: 2, wins: 1, sphere: "spirit" });
    expect(profile.bySphere.find((s) => s.sphere === "spirit")).toMatchObject({ games: 2, wins: 1 });
    expect(profile.bySeatCount).toMatchObject([{ seatCount: 1, games: 1 }, { seatCount: 2, games: 1, wins: 1 }]);
  });

  it("joins a line-up however its heroes were ordered, and keeps the most played", () => {
    const profile = profileOf([run({ id: "1", heroes: [["c", "a", "b"]] }), run({ id: "2", heroes: [["a", "b", "c"]] }), run({ id: "3", heroes: [["a", "d"]] })]);
    expect(profile.lineups[0]).toMatchObject({ heroes: ["a", "b", "c"], games: 2 });
    expect(profile.lineups).toHaveLength(2);
  });

  it("counts games by UTC month and leaves out a run with no time", () => {
    const profile = profileOf([run({ id: "1" }), run({ id: "2", endedAt: Date.UTC(2026, 2, 30) }), run({ id: "3", endedAt: Date.UTC(2026, 3, 1) }), run({ id: "4", endedAt: null, startedAt: null })]);
    expect(profile.byMonth).toEqual([{ month: "2026-03", games: 2 }, { month: "2026-04", games: 1 }]);
    expect(monthOf({ startedAt: null, endedAt: null })).toBeNull();
  });

  it("leaves a back-filled run's unknown fields out and does not break", () => {
    const profile = profileOf([run({ id: "1", rounds: null, score: null, activeMs: null, endedAt: null, heroes: [] })]);
    expect(profile.total).toMatchObject({ games: 1, wins: 1, activeMs: 0 });
    expect(profile.byScenario[0]).toMatchObject({ averageRounds: null, bestScore: null, activeMs: null });
    expect(profile.byHero).toEqual([]);
    expect(profile.lineups).toEqual([]);
  });
});
