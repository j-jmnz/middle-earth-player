import { describe, expect, it } from "vitest";

import { idOf, run, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import type { EngineStep } from "../../core/intents.ts";
import { settle } from "../../engine/machine.ts";
import type { ScenarioState } from "../../core/state.ts";
import { syncConstants } from "../../interpret/constants.ts";
import { eorlPutEngaged } from "./events.ts";
import { setSteeds, steedsOn } from "./steeds.ts";

// Rules: alep.steeds, alep.wild-steeds, alep.capturing-steeds; ledger lines 302052:A:1 to 302070:B:3 (docs/scenarios/oaths-of-the-rohirrim/fire-on-the-eastemnet.md, Steeds).
type Layout = Record<string, unknown>;
const table = (layout: Layout = {}) => tableFromLayout("fire-on-the-eastemnet", { stage: "302068", staging: ["302052", "302053"], ...layout } as never);
const open = (layout: Layout = {}) => {
  const made = table(layout);
  const state = settle({ ...syncConstants(made.state, made.ctx), window: null, mode: "stopped" }, made.ctx, []);
  return { made, state };
};
const on = (state: ScenarioState, code: string): number => steedsOn(state, idOf(state, code));
const give = (state: ScenarioState, code: string, amount: number): ScenarioState => setSteeds(state, idOf(state, code), amount);

describe("steeds sweep", () => {
  it("places the printed Steeds X of a card that enters play", () => {
    const { state } = open({ staging: ["302052", "302053", "302061"], active: "302062" });
    expect([on(state, "302061"), on(state, "302062"), on(state, "302068")]).toEqual([1, 4, 3]);
  });
});

describe("an enemy put into play engaged", () => {
  it("is named by an engage step and announced as engaged, so the Forced effects that hear an engagement hear it", () => {
    const { made, state } = open({ staging: ["302052", "302053", "302056"] });
    const steps: EngineStep[] = [];
    const enemyId = idOf(state, "302056");
    const put = eorlPutEngaged(state, enemyId, 0, made.ctx, steps);
    expect(steps).toEqual([{ kind: "engage", seat: 0, enemyId }]);
    expect(put.pendingEvents).toEqual([{ trigger: "engaged", seat: 0, subject: enemyId }]);
  });
});

describe("steeds verbs", () => {
  it("moves steeds from Wild Steeds to Captured Steeds and never more than it holds", () => {
    const { made, state } = open();
    const start = give(state, "302052", 2);
    const moved = run(made, start, { verb: "MoveSteeds", from: "wild", to: "captured", amount: 5 } as never);
    expect([on(moved, "302052"), on(moved, "302053")]).toEqual([0, 2]);
  });
});

describe("capturing and the Forced order", () => {
  it("each enemy in the staging area captures its steeds, one enemy after the other, with no window open", () => {
    const { made, state } = open({ staging: ["302052", "302053", "302056", "302057"] });
    const held = give(give(state, "302056", 2), "302057", 1);
    const done = run(made, held, { verb: "CaptureSteeds", each: "enemyInStaging" } as never);
    expect([on(done, "302056"), on(done, "302057"), on(done, "302053"), done.stack.length, done.window]).toEqual([0, 0, 3, 0, null]);
  });
});
