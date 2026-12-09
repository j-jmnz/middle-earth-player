// Rules: alep.caves-movement, alep.search-this-cave, alep.clues, rr.travel, rr.destroy, rr.player-elimination, rr.threat-elimination-level, rr.removed-from-game (data/rules/entries.json); ledger lines 304143:B:3, 304142:B:3, 304143:A:1, 304135:A:1, 304124:A:1, 304136:A:1
import { describe, expect, it } from "vitest";

import { atTravel, caveOf, takeAction } from "../../../../test/harness/caves/travel-kit.ts";
import { idOf, legalIntents, opened, revealFromTop, send, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";

// The scenario played with real moves from a built map: the win from the first search to Helm's defeat, and the ways to lose. Each move is an intent the engine offers; the table is built with the scene kit and the caves harness. A verdict is set at once and leaves no window open.
const ALL = Array.from({ length: 12 }, (_, at) => String(304130 + at));
const verdictAtOnce = (state: ScenarioState, ctx: Parameters<typeof legalIntents>[1]): void => {
  expect(state.window).toBeNull();
  expect(legalIntents(state, ctx)).toEqual([]);
};

describe("the win", () => {
  it("304143:B:3 plays from the last search of stage 1 to Helm's defeat: the Horn is found, Helm flips, and his defeat on side B wins at once", () => {
    // 2 undamaged caves besides the Horn's: the clue under Crossroads names Dead End (304131), the Horn goes to the other, Guarded Hall (304139).
    const damage = ALL.filter((code) => code !== "304131" && code !== "304139");
    const start = atTravel({ stage: "304142", staging: ["304112"], setAside: ["304111"], discard: ["f3"], caves: { at: ["304135"], helm: "304141", clues: { "304135": "304119" }, damage, progress: { "304135": 4 } } });
    // 1. The Crossroads search: the last undamaged cave but the Horn's is ruled out and the stage advances at once.
    const searched = takeAction(start, "304135");
    expect(searched.state.questStage != null ? searched.state.cards[searched.state.questStage]?.code : null).toBe("304143");
    expect(caveOf(searched.state, "304131")?.damage).toBe(1);
    const horn = searched.state.cards[idOf(searched.state, "304111")];
    expect([horn?.zone, horn?.host]).toEqual(["under", idOf(searched.state, "304139")]);
    // 2. Stage 2's Travel Action: 4 progress from the player's cave to move to Guarded Hall, which is connected to Crossroads.
    const stage = { ...start, run: searched };
    const moved = takeAction(stage, "304143", [idOf(searched.state, "304139")]);
    expect(moved.state.caves?.at[0]).toBe(idOf(moved.state, "304139"));
    // 3. Guarded Hall's Travel Action engages the topmost enemy of the encounter discard pile and searches: the Horn is revealed and Helm flips to side B.
    const found = takeAction({ ...start, run: moved }, "304139", []);
    expect(found.state.cards[idOf(found.state, "304112")]?.face).toBe("B");
    expect(found.state.cards[idOf(found.state, "304111")]?.zone).toBe("staging");
    // 4. Combat: both heroes attack Helm (Attack 2 against Defense 2 each: 2 damage), who has 8 damage of his 10 hit points.
    const helm = idOf(found.state, "304112");
    const state = { ...updateCard(found.state, helm, { damage: 8 }), phase: "Combat" as const, mode: "playerAttacks" as const, window: { kind: "playerAttack" as const }, stageCleared: false };
    const before = opened(start.made, state);
    expect(before.state.stageCleared).toBe(false);
    const after = send(before, { type: "DeclareAttackers", enemyId: helm, attackerIds: [idOf(state, "dh1"), idOf(state, "dh2")] }, start.made.ctx);
    expect(after.state.stageCleared).toBe(true);
    expect(after.state.lost).toBe(false);
    verdictAtOnce(after.state, start.made.ctx);
  });
});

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
