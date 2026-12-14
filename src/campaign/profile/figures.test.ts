import { describe, expect, it } from "vitest";

import { PLAY_FACTS_VERSION, type PlayFacts } from "../run-facts/play-facts.ts";
import { causeGroup, endingsOf } from "./endings.ts";
import { paceOf } from "./pace.ts";
import { pairsOf } from "./pairs.ts";
import { playFiguresOf } from "./play-figures.ts";
import { profileOf, type ProfileRun } from "./profile.ts";
import { progressOf } from "./progress.ts";
import { readRun } from "./run.ts";
import { setupFiguresOf } from "./setup-figures.ts";

const DAY = 86_400_000;
const run = (over: Partial<ProfileRun> & { id: string }): ProfileRun => ({
  scenarioId: "q1",
  result: "won",
  seatCount: 1,
  heroes: [["a", "b", "c"]],
  rounds: 5,
  score: 40,
  startedAt: null,
  endedAt: Date.UTC(2026, 2, 1),
  activeMs: 3_600_000,
  lossCause: null,
  threats: null,
  setup: null,
  play: null,
  ...over,
});
const read = (runs: ProfileRun[]) => runs.map(readRun);
const facts = (over: Partial<PlayFacts> = {}): PlayFacts => ({
  version: PLAY_FACTS_VERSION,
  bestMargin: 3,
  fewestCommitted: 2,
  destroyed: 4,
  byPhase: { Combat: 3, Quest: 1 },
  byAttack: 3,
  byTrait: { Orc: 3, Spider: 1 },
  mostInCombat: 2,
  mostAttackers: 2,
  biggestAttack: 7,
  endTraits: [],
  defences: 1,
  cleanMost: 1,
  coveredEveryPlayer: false,
  explored: 2,
  heroesDestroyed: 1,
  alliesDestroyed: 2,
  heroesLeft: [2],
  questSizes: [3, 5],
  ...over,
});
const setup = (difficulty: string, prebuilt: (boolean | null)[], modeCard: string | null = null) => ({ difficulty, modeCard, seats: prebuilt.map((flag) => ({ deckId: null, prebuilt: flag, packs: null })) });

describe("endings", () => {
  it("groups a loss cause by what ended the game", () => {
    expect(causeGroup("Threat reached 50")).toBe("Threat reached the elimination level");
    expect(causeGroup("No seats remain")).toBe("Every player is eliminated");
    expect(causeGroup("Every player is eliminated. Player 1's last hero was destroyed.")).toBe("Every hero destroyed");
    expect(causeGroup("The Balrog wakes.")).toBe("The Balrog wakes");
  });

  it("counts lost games by cause, in all and by quest, and leaves out a loss with no cause", () => {
    const e = endingsOf(
      read([
        run({ id: "1", result: "lost", lossCause: "Threat reached 50" }),
        run({ id: "2", result: "lost", lossCause: "Threat reached 50", scenarioId: "q2" }),
        run({ id: "3", result: "lost", lossCause: "Doom" }),
        run({ id: "4", result: "lost" }),
        run({ id: "5" }),
      ]),
    );
    expect(e.losses.games).toBe(3);
    expect(e.losses.causes[0]).toEqual({ cause: "Threat reached the elimination level", games: 2 });
    expect(e.losses.byScenario[0]).toMatchObject({ scenarioId: "q1", games: 2 });
  });

  it("averages the highest seat's end threat and keeps the three closest wins", () => {
    const e = endingsOf(read([run({ id: "1", threats: [30, 44] }), run({ id: "2", threats: [20] }), run({ id: "3", threats: [47], result: "lost", lossCause: "x" }), run({ id: "4", threats: [49] }), run({ id: "5", threats: [40] }), run({ id: "6", threats: [35] }), run({ id: "7", threats: null })]));
    expect(e.threat).toEqual({ games: 6, average: (44 + 20 + 47 + 49 + 40 + 35) / 6 });
    expect(e.escapes.map((x) => x.runId)).toEqual(["4", "1", "5"]);
    expect(endingsOf([]).threat).toBeNull();
  });
});

describe("setup figures", () => {
  it("splits by difficulty, mode card and pre-built against own", () => {
    const f = setupFiguresOf(
      read([
        run({ id: "1", setup: setup("Normal", [true]) }),
        run({ id: "2", setup: setup("Normal", [false], "hard"), result: "lost" }),
        run({ id: "3", setup: setup("Easy", [true, false]) }),
        run({ id: "4", setup: setup("Easy", [null]) }),
        run({ id: "5", setup: null }),
        run({ id: "6", setup: { nonsense: true } }),
      ]),
    );
    expect(f.byDifficulty.map((d) => [d.difficulty, d.games])).toEqual([["Easy", 2], ["Normal", 2]]);
    expect(f.byModeCard).toMatchObject([{ modeCard: "Hard", games: 1, wins: 0 }]);
    expect(f.byDeck).toMatchObject([{ prebuilt: true, games: 1, wins: 1 }, { prebuilt: false, games: 1, wins: 0 }]);
  });
});

describe("play figures", () => {
  it("is null when no run's facts read", () => {
    expect(playFiguresOf(read([run({ id: "1" }), run({ id: "2", play: { version: 99 } })]))).toBeNull();
  });

  it("sums the facts of the runs that have them and says how many", () => {
    const f = playFiguresOf(read([run({ id: "1", play: facts() }), run({ id: "2", play: facts({ biggestAttack: 9, questSizes: undefined, heroesDestroyed: 3 }), scenarioId: "q2" }), run({ id: "3" })]));
    expect(f).toMatchObject({ games: 2, of: 3, enemies: 8, biggestAttack: 9, explored: 4, largestPush: 5, heroesDestroyed: 4, alliesDestroyed: 4 });
    expect(f?.byPhase[0]).toEqual({ phase: "Combat", destroyed: 6 });
    expect(f?.byTrait[0]).toEqual({ trait: "Orc", destroyed: 6 });
    expect(f?.deadliest.map((q) => [q.scenarioId, q.perGame])).toEqual([["q2", 3], ["q1", 1]]);
  });

  it("has no largest push when no run kept the quest sizes", () => {
    expect(playFiguresOf(read([run({ id: "1", play: facts({ questSizes: undefined, version: 2 }) })]))?.largestPush).toBeNull();
  });
});

describe("pace", () => {
  it("finds the streaks in the order games ended and ignores a run with no time", () => {
    const at = (n: number) => Date.UTC(2026, 2, 1) + n * DAY;
    const p = paceOf(read([run({ id: "1", endedAt: at(3), result: "lost" }), run({ id: "2", endedAt: at(0) }), run({ id: "3", endedAt: at(1) }), run({ id: "4", endedAt: at(2), result: "lost" }), run({ id: "5", endedAt: at(4), result: "lost" }), run({ id: "6", endedAt: null })]));
    expect(p).toMatchObject({ longestWin: 2, longestLoss: 3, current: { result: "lost", games: 3 } });
    expect(p.perWeek).toBe(5);
  });

  it("gives games a week over the weeks between the first and the last, and the longest game", () => {
    const p = paceOf(read([run({ id: "1", endedAt: 0, activeMs: 10 }), run({ id: "2", endedAt: 14 * DAY, activeMs: 50 }), run({ id: "3", endedAt: 7 * DAY, activeMs: null })]));
    expect(p.perWeek).toBe(1.5);
    expect(p.longest).toEqual({ runId: "2", scenarioId: "q1", activeMs: 50 });
    expect(paceOf([])).toEqual({ longestWin: 0, longestLoss: 0, current: null, perWeek: null, longest: null });
  });
});

describe("pairs", () => {
  it("keeps the pairs of three games or more by win rate", () => {
    const games = [
      run({ id: "1", heroes: [["a", "b"]] }),
      run({ id: "2", heroes: [["b", "a"]] }),
      run({ id: "3", heroes: [["a"], ["b", "c"]], result: "lost" }),
      run({ id: "4", heroes: [["a", "c"]] }),
    ];
    const pairs = pairsOf(read(games));
    expect(pairs).toHaveLength(1);
    expect(pairs[0]).toMatchObject({ heroes: ["a", "b"], games: 3, wins: 2 });
  });
});

describe("progress", () => {
  it("lists the quests won and not won for the boxes played only", () => {
    const boxes = [{ id: "x", name: "X", scenarios: ["q1", "q2", "q3"] }, { id: "y", name: "Y", scenarios: ["q9"] }];
    const progress = progressOf(read([run({ id: "1" }), run({ id: "2", scenarioId: "q2", result: "lost" })]), boxes);
    expect(progress).toEqual([{ id: "x", name: "X", won: ["q1"], unwon: ["q2", "q3"] }]);
  });

  it("reaches the profile with the boxes passed in", () => {
    const profile = profileOf([run({ id: "1" })], () => null, [{ id: "x", name: "X", scenarios: ["q1"] }]);
    expect(profile.progress).toHaveLength(1);
    expect(profileOf([run({ id: "1" })]).progress).toEqual([]);
  });
});
