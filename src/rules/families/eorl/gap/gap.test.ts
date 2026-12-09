import { describe, expect, it } from "vitest";

import { idOf, run, tableFromLayout } from "../../../../../test/harness/scene-kit.ts";
import { settle } from "../../../engine/machine.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { syncConstants } from "../../../interpret/constants.ts";
import { frostbiteOf } from "./frostbite.ts";
import { snowbankCopies } from "./snowbank.ts";

// Rules: alep.frostbite, mec108.time-x, rr.replacement-effects, rr.explored; ledger lines 303085:A:2, 303088:A:1, 303097:A:1, 303098:A:1 (docs/scenarios/oaths-of-the-rohirrim/the-gap-of-rohan.md, Frostbite, Gálmód and Snowbank and the Escort).
type Layout = Record<string, unknown>;
const open = (layout: Layout = {}) => {
  const made = tableFromLayout("the-gap-of-rohan", { stage: "303098", staging: ["303084", "303088"], ...layout } as never);
  const state = settle({ ...syncConstants(made.state, made.ctx), window: null, mode: "stopped" }, made.ctx, []);
  return { made, state };
};
const progress = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.progress ?? 0;

describe("Frostbite", () => {
  it("reads the value printed on the main quest stage in play", () => {
    expect(frostbiteOf(open({ stage: "303097" }).state, open().made.ctx)).toBe(1);
    const { made, state } = open();
    expect(frostbiteOf(state, made.ctx)).toBe(2);
  });

  it("exhausts as many ready characters as the value says", () => {
    const { made, state } = open();
    const done = run(made, state, { verb: "ExhaustCharacters", amount: { frostbite: true } } as never);
    expect(done.seats[0]!.heroes.filter((id) => done.cards[id]?.exhausted)).toHaveLength(2);
  });

  it("exhausts all of them when fewer are ready than the value says", () => {
    const { made, state } = open({ exhaustedCards: ["dh2"] });
    expect(frostbiteOf(state, made.ctx)).toBe(2);
    expect(state.cards[idOf(state, "dh2")]?.exhausted).toBe(true);
    const done = run(made, state, { verb: "ExhaustCharacters", amount: { frostbite: true } } as never);
    expect(done.cards[idOf(done, "dh1")]?.exhausted).toBe(true);
  });
});

describe("Gálmód's time counters", () => {
  it("puts the printed 7 on him when the verb names no amount, and the amount named otherwise", () => {
    const { made, state } = open();
    const seven = run(made, state, { verb: "AddTimeCounters", code: "303084" } as never);
    const one = run(made, state, { verb: "AddTimeCounters", code: "303084", amount: 1 } as never);
    const id = idOf(state, "303084");
    expect([seven.cards[id]?.resources, one.cards[id]?.resources]).toEqual([7, 1]);
  });
});

describe("Snowbank", () => {
  it("takes the progress placed on the main quest, whole, and the quest gets none", () => {
    const { made, state } = open();
    expect(snowbankCopies(state)).toEqual([idOf(state, "303088")]);
    const done = run(made, state, { verb: "PlaceProgressOn", amount: 2, target: "self" } as never, { sourceId: idOf(state, "303098") });
    expect([progress(done, "303098"), progress(done, "303088")]).toEqual([0, 2]);
  });

  it("loses what the copy cannot hold when it is explored", () => {
    const { made, state } = open();
    const done = run(made, state, { verb: "PlaceProgressOn", amount: 5, target: "self" } as never, { sourceId: idOf(state, "303098") });
    expect(progress(done, "303098")).toBe(0);
    expect(done.cards[idOf(state, "303088")]?.zone).not.toBe("staging");
  });

  it("is no replacement for progress placed on a Snowbank itself", () => {
    const { made, state } = open();
    const done = run(made, state, { verb: "PlaceProgressOn", amount: 1, target: "self" } as never, { sourceId: idOf(state, "303088") });
    expect(progress(done, "303088")).toBe(1);
  });
});

describe("Gálmód's Escort", () => {
  it("takes damage as progress on Snowbank first, and takes none itself", () => {
    const { made, state } = open({ staging: ["303084", "303088"], attached: [{ code: "303085", to: "303084", guard: true }] });
    const done = run(made, state, { verb: "DamageCard", amount: 2, target: "self" } as never, { sourceId: idOf(state, "303085") });
    const escort = done.cards[idOf(state, "303085")];
    expect([escort?.damage, progress(done, "303088")]).toEqual([0, 2]);
  });

  it("takes the damage itself when no copy of Snowbank is in the staging area", () => {
    const { made, state } = open({ staging: ["303084"], attached: [{ code: "303085", to: "303084", guard: true }] });
    const done = run(made, state, { verb: "DamageCard", amount: 2, target: "self" } as never, { sourceId: idOf(state, "303085") });
    expect(done.cards[idOf(state, "303085")]?.damage).toBe(2);
  });
});
