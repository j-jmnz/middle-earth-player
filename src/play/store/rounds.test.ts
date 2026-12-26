import { beforeAll, describe, expect, it } from "vitest";

import { expectOk } from "../../rules/core/test-fixture.ts";
import { reduce, startScenario, type EngineStep, type ReduceContext, type ScenarioState } from "../../rules/engine/reduce.ts";
import { starterStart, starterWorld } from "../../../test/scenarios/a-shadow-of-the-past/game.ts";

import { logPage, nextRounds, NO_ROUNDS } from "./rounds.ts";
import { createTableStore } from "./store.ts";

// The Log's record of the whole game (docs/design-system-table.md, Reading panels): each round's steps stay when the next round starts, the refresh and what ends a round belong to the round
// it ends (rr.step-7-3), and an Undo over the end of a round brings the round back.
let ctx: ReduceContext;
let state: ScenarioState;

beforeAll(async () => {
  ctx = (await starterWorld("stealth-and-steadfastness")).ctx;
  state = expectOk(reduce(startScenario(starterStart("stealth-and-steadfastness", 1), ctx), { type: "Keep" }, ctx)).state;
});

const commit = (cardId: string): EngineStep => ({ kind: "commit", cardId });
const threat: EngineStep = { kind: "threat", seat: 0, amount: 1, cause: { rule: "rr.step-7-3" } };
const collect: EngineStep = { kind: "gainResource", seat: 0, heroId: "h", cause: { rule: "rr.step-1-2" } };
const inRound = (round: number): ScenarioState => ({ ...state, round });

describe("the rounds of a game", () => {
  it("gives a finished round its refresh and its last steps, and starts the new one at its Resource phase", () => {
    const first = nextRounds(NO_ROUNDS, inRound(1), inRound(1), [commit("a")]);
    expect(first).toEqual({ earlier: [], roundSteps: [commit("a")] });
    const second = nextRounds(first, inRound(1), inRound(2), [threat, commit("end"), collect, commit("b")]);
    expect(second).toEqual({ earlier: [{ round: 1, steps: [commit("a"), threat, commit("end")] }], roundSteps: [collect, commit("b")] });
    // A round with no collection and no draw starts after the refresh's threat.
    expect(nextRounds(second, inRound(2), inRound(3), [threat, commit("c")])).toEqual({ earlier: [...second.earlier, { round: 2, steps: [collect, commit("b"), threat] }], roundSteps: [commit("c")] });
  });

  it("keeps the Setup as round 0 only when it wrote a step", () => {
    expect(nextRounds(NO_ROUNDS, inRound(0), inRound(1), [collect]).earlier).toEqual([]);
    expect(nextRounds(NO_ROUNDS, inRound(0), inRound(1), [commit("setup"), collect])).toEqual({ earlier: [{ round: 0, steps: [commit("setup")] }], roundSteps: [collect] });
  });

  it("keeps the same lists while nothing is told, so the Log does not rebuild", () => {
    const kept = { earlier: [{ round: 1, steps: [commit("a")] }], roundSteps: [commit("b")] };
    const next = nextRounds(kept, inRound(2), inRound(2), []);
    expect(next.earlier).toBe(kept.earlier);
    expect(next.roundSteps).toBe(kept.roundSteps);
  });

  it("Undo over the end of a round goes back to that round's log", () => {
    const earlier = [{ round: 1, steps: [commit("a")] }];
    const back = { before: inRound(2), earlier, roundSteps: [commit("b")], intent: { type: "Pass" as const }, steps: [threat] };
    const store = createTableStore({ ctx, game: inRound(3), earlier: [...earlier, { round: 2, steps: [commit("b"), threat] }], roundSteps: [collect], history: [back] });
    expect(store.getState().undo()).toBe(true);
    expect(store.getState()).toMatchObject({ earlier, roundSteps: [commit("b")] });
  });
});

describe("a page of the Log", () => {
  const kept = { earlier: [{ round: 0, steps: [commit("setup")] }, { round: 1, steps: [commit("a")] }], roundSteps: [commit("b")] };

  it("is the round being played, with the way back, and each earlier round has the way on", () => {
    expect(logPage(kept, 2, null)).toEqual({ round: 2, steps: kept.roundSteps, previous: 1, next: null });
    expect(logPage(kept, 2, 1)).toEqual({ round: 1, steps: [commit("a")], previous: 0, next: 2 });
    expect(logPage(kept, 2, 0)).toEqual({ round: 0, steps: [commit("setup")], previous: null, next: 1 });
  });

  it("is the round being played when the round asked for is not kept", () => {
    expect(logPage(kept, 2, 7).round).toBe(2);
    expect(logPage(NO_ROUNDS, 1, null)).toEqual({ round: 1, steps: [], previous: null, next: null });
  });
});
