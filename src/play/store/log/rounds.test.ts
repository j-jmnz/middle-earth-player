import { beforeAll, describe, expect, it } from "vitest";

import { expectOk } from "../../../rules/core/test-fixture.ts";
import { reduce, startScenario, type EngineStep, type ReduceContext, type ScenarioState } from "../../../rules/engine/reduce.ts";
import { noteRise } from "../../../rules/engine/step-notes.ts";
import { starterStart, starterWorld } from "../../../../test/scenarios/a-shadow-of-the-past/game.ts";

import { finishedRound, finishedSteps, logPage, nextRounds, NO_ROUNDS, type Rounds } from "./rounds.ts";
import { createTableStore } from "../store.ts";

// The Log's record of the whole game (docs/design-system-table.md, Reading panels): each round's steps stay when the next round starts, the refresh and what ends a round belong to the round
// it ends (rr.step-7-3), where the engine raised the round (src/rules/engine/step-notes.ts), and an Undo over the end of a round brings the round back.
let ctx: ReduceContext;
let state: ScenarioState;

beforeAll(async () => {
  ctx = (await starterWorld("stealth-and-steadfastness")).ctx;
  state = expectOk(reduce(startScenario(starterStart("stealth-and-steadfastness", 1), ctx), { type: "Keep" }, ctx)).state;
});

const commit = (cardId: string): EngineStep => ({ kind: "commit", cardId });
const threat: EngineStep = { kind: "threat", seat: 0, amount: 1, cause: { rule: "rr.step-7-3" } };
const collect: EngineStep = { kind: "gainResource", seat: 0, heroId: "h", cause: { rule: "rr.step-1-2" } };
const forced: EngineStep = { kind: "threat", seat: 0, amount: 2, cause: { effect: "07033:forced:2", line: "07033:A:2" } };
// A step list as a reduce returns it when the round rose with the first `at` steps behind it.
const risen = (at: number, steps: EngineStep[], table: ScenarioState = inRound(2)): EngineStep[] => {
  noteRise(steps, table, at);
  return steps;
};
const inRound = (round: number): ScenarioState => ({ ...state, round });
// The rounds without what is kept beside their steps (round-notes.ts), which has its own tests below.
const listed = (kept: Rounds) => ({ earlier: kept.earlier.map(({ round, steps }) => ({ round, steps })), roundSteps: kept.roundSteps });

describe("the rounds of a game", () => {
  it("splits a move that ends a round where the round rose", () => {
    const first = nextRounds(NO_ROUNDS, inRound(1), inRound(1), [commit("a")]);
    expect(listed(first)).toEqual({ earlier: [], roundSteps: [commit("a")] });
    // After the refresh's threat an end-of-round effect is the old round's; before the collection a Forced effect of the new round is the new one's.
    const second = nextRounds(first, inRound(1), inRound(2), risen(2, [threat, commit("end"), forced, collect]));
    expect(listed(second)).toEqual({ earlier: [{ round: 1, steps: [commit("a"), threat, commit("end")] }], roundSteps: [forced, collect] });
    expect(finishedSteps(second, 1)).toEqual([commit("a"), threat, commit("end")]);
    // The list says nothing of a rise: every step is the old round's.
    expect(nextRounds(second, inRound(2), inRound(3), [threat]).earlier.at(-1)).toMatchObject({ round: 2, steps: [forced, collect, threat] });
  });

  it("sums a finished round up on the table it left, before the next round's threat", () => {
    const table = inRound(2);
    const steps = risen(1, [threat, forced], table);
    const after = { ...table };
    const ended = finishedRound(nextRounds(NO_ROUNDS, inRound(1), after, steps), inRound(1), after, steps);
    expect(ended).toMatchObject({ round: 1, steps: [threat] });
    expect(ended.table).toBe(table);
  });

  it("keeps a finished round only when it has a line to read", () => {
    const push: EngineStep = { kind: "push", frame: "setup", cardId: null, peril: false };
    expect(listed(nextRounds(NO_ROUNDS, inRound(0), inRound(1), risen(0, [collect])))).toEqual({ earlier: [], roundSteps: [collect] });
    const bare = nextRounds(NO_ROUNDS, inRound(0), inRound(1), risen(1, [push, collect]));
    expect(listed(bare)).toEqual({ earlier: [], roundSteps: [collect] });
    expect(finishedSteps(bare, 0)).toEqual([]);
    expect(listed(nextRounds(NO_ROUNDS, inRound(0), inRound(1), risen(1, [commit("setup"), collect])))).toEqual({ earlier: [{ round: 0, steps: [commit("setup")] }], roundSteps: [collect] });
  });

  it("keeps the same lists while nothing is told, so the Log does not rebuild", () => {
    const kept = { earlier: [{ round: 1, steps: [commit("a")] }], roundSteps: [commit("b")] };
    const next = nextRounds(kept, inRound(2), inRound(2), []);
    expect(next.earlier).toBe(kept.earlier);
    expect(next.roundSteps).toBe(kept.roundSteps);
  });

  it("keeps a move of the player beside the steps, and the tables the round started and ended on", () => {
    const [from, to] = [inRound(1), inRound(1)];
    const first = nextRounds(NO_ROUNDS, from, to, [commit("a")]);
    const moved = nextRounds(first, to, to, [], undefined, { type: "Mulligan" });
    expect(moved.roundSteps).toBe(first.roundSteps);
    expect(moved.roundNotes?.moves).toMatchObject([{ at: 1, seat: 0, together: false, inHand: false, intent: { type: "Mulligan" } }]);
    // A pass changes nothing and has no line, and a choice not to travel says nothing happened; a commitment is told by its step.
    expect(nextRounds(moved, to, to, [], undefined, { type: "Pass" }).roundNotes?.moves).toHaveLength(1);
    expect(nextRounds(moved, to, to, [], undefined, { type: "DeclineTravel" }).roundNotes?.moves).toHaveLength(1);
    const table = inRound(2);
    const next = nextRounds(moved, to, table, risen(1, [threat, collect], table));
    expect(next.earlier[0]?.notes?.start).toBe(from);
    expect(next.earlier[0]?.notes?.end).toBe(table);
    expect(next.roundNotes).toMatchObject({ moves: [], start: table, end: null });
  });

  it("keeps the threat each raise left, and a place for each step", () => {
    const before = inRound(1);
    const was = before.seats[0]?.threat ?? 0;
    const { roundNotes } = nextRounds(NO_ROUNDS, before, before, [threat, commit("a"), threat]);
    expect(roundNotes?.places.map((place) => place.threat)).toEqual([was + 1, undefined, was + 2]);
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
