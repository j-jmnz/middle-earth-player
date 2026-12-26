import { describe, expect, it } from "vitest";

import { bestWin } from "./best-win.ts";
import type { RunRecord } from "./runs.ts";

// The Log's "Your best win" (docs/design-system-table.md, Reading panels): the lowest score (ltp.scoring) of the same game, never of another scenario, difficulty or number of players.
const run = (over: Partial<RunRecord>): RunRecord => ({ scenarioId: "s", seatCount: 2, result: "won", lossCause: null, score: 180, rounds: 5, setup: { difficulty: "Normal", modeCard: null, seats: [] }, ...over }) as RunRecord;
const of = { scenarioId: "s", seatCount: 2, difficulty: "Normal" };

describe("the best win of a scenario", () => {
  it("is the lowest score, with its rounds", () => {
    expect(bestWin([run({}), run({ score: 168, rounds: 4 }), run({ score: 175, rounds: 3 })], of)).toEqual({ score: 168, rounds: 4 });
    expect(bestWin([], of)).toBeNull();
  });

  it("leaves out another game, a loss, a game every player fell in and a run with no difficulty kept", () => {
    const others = [{ scenarioId: "t" }, { seatCount: 1 as const }, { setup: null }, { result: "lost" as const, score: null }, { lossCause: "Every player fell" }, { score: null }];
    expect(bestWin([...others.map((over) => run({ score: 100, ...over })), run({ score: 100, setup: { difficulty: "Easy", modeCard: null, seats: [] } })], of)).toBeNull();
  });
});
