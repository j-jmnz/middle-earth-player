// Rules: alep.caves-movement, alep.search-this-cave, alep.clues, rr.travel, rr.destroy, rr.player-elimination, rr.threat-elimination-level, rr.removed-from-game (data/rules/entries.json); ledger lines 304143:B:3, 304142:B:3, 304143:A:1, 304135:A:1, 304124:A:1, 304136:A:1
import { describe, expect, it } from "vitest";

import { atTravel, takeAction } from "../../../../test/harness/caves/travel-kit.ts";
import { idOf, legalIntents, revealFromTop, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";

// The scenario played with real moves from a built map: the ways to lose (the goldens play the win). Each move is an intent the engine offers; the table is built with the scene kit and the caves harness. A verdict is set at once and leaves no window open.
const verdictAtOnce = (state: ScenarioState, ctx: Parameters<typeof legalIntents>[1]): void => {
  expect(state.window).toBeNull();
  expect(legalIntents(state, ctx)).toEqual([]);
};

describe("the losses", () => {
  const board = (layout: Layout) => tableFromLayout("the-glittering-caves", { stage: "304142", caves: {}, ...layout } as Layout);

  it("304135:A:1 a player at 48 threat who travels to Crossroads and raises it by 3 is eliminated and the players lose at once", () => {
    const start = atTravel({ stage: "304142", threat: [48, 28], caves: { at: ["304134"], progress: { "304134": 4 } } });
    const run = takeAction(start, "304142", [idOf(start.run.state, "304135")]);
    expect(run.state.seats[0]?.threat).toBeGreaterThanOrEqual(50);
    expect(run.state.lost).toBe(true);
    verdictAtOnce(run.state, start.made.ctx);
  });

  it("304124:A:1 Killing with Fear deals 1 damage to the exhausted heroes at the last hit points: every hero dies and the players lose at once", () => {
    const made = board({ deck: ["f0"], exhaustedCards: ["dh1", "dh2"], caves: { at: ["304140"], helm: "304141" } });
    const hurt = ["dh1", "dh2"].reduce((state, code) => updateCard(state, idOf(state, code), { damage: 5 }), syncConstants(made.state, made.ctx));
    const done = revealFromTop(hurt, made.ctx, "304124", []).state;
    const settled = settle({ ...done, window: null }, made.ctx, []);
    expect(settled.lost).toBe(true);
    verdictAtOnce(settled, made.ctx);
  });

  it("304136:A:1 heroes destroyed at Dark Pit are removed from the game, count as killed, and the players lose at once", () => {
    const made = board({ caves: { at: ["304136"] } });
    const hurt = ["dh1", "dh2"].reduce((state, code) => updateCard(state, idOf(state, code), { damage: 6 }), syncConstants(made.state, made.ctx));
    const settled = settle({ ...hurt, window: null, mode: "stopped" }, made.ctx, []);
    expect(settled.cards[idOf(settled, "dh1")]?.zone).toBe("removed");
    expect(settled.lost).toBe(true);
    verdictAtOnce(settled, made.ctx);
  });
});
