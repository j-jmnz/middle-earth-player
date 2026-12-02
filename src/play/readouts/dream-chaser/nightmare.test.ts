// Rules: rr.quest-advancement, rr.lasting-effects, mec108.side-quests-in-play (data/rules/entries.json); ledger lines 905211:A:1, 905301:A:4, 905405:A:1. The Dream-chaser Nightmare dials, read from tables the layout kit builds and the modifiers the cards leave.
import { describe, expect, it } from "vitest";

import type { ScenarioState } from "../../../rules/core/state.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { scenarioDials } from "../scenario-dials.ts";
import { dreamChaserNightmareDials } from "./nightmare.ts";

const held = (state: ScenarioState, ...stats: readonly [string, number][]): ScenarioState => ({ ...state, modifiers: [...state.modifiers, ...stats.map(([stat, amount]) => ({ instanceId: "table", sourceId: "x", stat: stat as never, amount, until: "endOfRound" as const }))] });
const dials = (id: string, layout: Layout, ...stats: readonly [string, number][]) => {
  const made = tableFromLayout(id, layout, { extra: ["905301", "905302", "905405", "905403", "12124"] });
  const state = held(syncConstants(made.state, made.ctx), ...stats);
  return { all: dreamChaserNightmareDials(state, (code) => made.cards.get(code)?.name ?? code), state, made };
};

describe("the Dream-chaser Nightmare dials", () => {
  it("905211:A:1 shows the progress placed on Underwater locations this phase against X x 2, the held limit less its stored 1", () => {
    const quiet = dials("the-drowned-ruins", {});
    expect(quiet.all).toEqual([]);
    const four = dials("the-drowned-ruins", {}, ["underwaterProgressLimit", 5], ["underwaterProgressPlaced", 3]);
    expect(four.all).toHaveLength(1);
    expect(four.all[0]).toMatchObject({ id: "underwater", value: 3, limit: 4, limitWords: "No more than 4 progress on Underwater locations this phase" });
    expect(four.all[0]!.warn).toBeUndefined();
    const full = dials("the-drowned-ruins", {}, ["underwaterProgressLimit", 5], ["underwaterProgressPlaced", 4]);
    expect(full.all[0]!.warn).toMatchObject({ level: "near" });
    // X of 0 holds the limit at 1: the dial says no more than 0.
    const none = dials("the-drowned-ruins", {}, ["underwaterProgressLimit", 1]);
    expect(none.all[0]).toMatchObject({ value: 0, limit: 0 });
    expect(none.all[0]!.warn).toMatchObject({ level: "near" });
    // A limit of 0 says plainly that nothing can be placed.
    expect(none.all[0]).toMatchObject({ limitWords: "No progress can be placed on Underwater locations this phase", note: "No progress can be placed on Underwater locations this phase." });
  });

  it("905301:A:4 shows the progress placed on the current quest this round against the cap of 5 while a player is engaged with Raider Flagship", () => {
    expect(dials("a-storm-on-cobas-haven", { engaged: ["f0"], nightmare: "905301" }).all).toEqual([]);
    const engaged = dials("a-storm-on-cobas-haven", { engaged: ["12124"], nightmare: "905301" });
    expect(engaged.all).toHaveLength(1);
    expect(engaged.all[0]).toMatchObject({ id: "cap", limit: 5, value: 0 });
    const placed = dials("a-storm-on-cobas-haven", { engaged: ["12124"], nightmare: "905301" }, ["questProgressPlaced", 5]);
    expect(placed.all[0]).toMatchObject({ value: 5, limit: 5 });
    expect(placed.all[0]!.warn).toMatchObject({ level: "near" });
  });

  it("905405:A:1 shows the progress Umbar Bridge has canceled this round against the first X, the most resources on a Raider", () => {
    expect(dials("the-city-of-corsairs", {}).all).toEqual([]);
    const some = dials("the-city-of-corsairs", {}, ["questProgressCancel", 3], ["questProgressCancelled", 1]);
    expect(some.all[0]).toMatchObject({ id: "cancel", label: "Bridge", value: 1, limit: 3, limitWords: "The first 3 progress on the current quest is canceled each round" });
    expect(some.all[0]!.warn).toBeUndefined();
    const done = dials("the-city-of-corsairs", {}, ["questProgressCancel", 3], ["questProgressCancelled", 3]);
    expect(done.all[0]!.warn).toMatchObject({ level: "near" });
  });

  it("the top bar holds the dials of the scenario only", () => {
    const made = dials("the-city-of-corsairs", {}, ["questProgressCancel", 2]);
    expect(scenarioDials(made.state, made.made.ctx, (code) => code).map((dial) => dial.id)).toContain("cancel");
    const other = dials("the-drowned-ruins", {}, ["questProgressCancel", 2]);
    expect(other.all).toEqual([]);
  });
});
