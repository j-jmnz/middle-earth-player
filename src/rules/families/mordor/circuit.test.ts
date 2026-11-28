// Rules: vom.the-circuit, vom.race-keyword, vom.racing-x-tests, vom.racing-x-tests-example, rr.damage, rr.cancel (data/rules/entries.json); ledger lines 22064:A:1, 22064:A:2, 22065:A:2, 22066:A:3, 22067:A:2, 22069:A:1, 22070:A:1, 22075:B:1, 22075:B:2, 22080:B:2.
// The circuit of Challenge of the Wainriders, the cases the printed lines do not name: a race stage that fills the next one, a test with no ready character, a lap, the damage verbs, the circuit condition, the Race keyword's bar on a real player record, and the events
// Narrow Pass leaves in the queue. The lines themselves are tested in src/campaign/scenarios/challenge-of-the-wainriders/lines.test.ts and lines-cards.test.ts.
import { describe, expect, it } from "vitest";

import { ruleCause } from "../../core/cause.ts";
import { placeDamage } from "../../core/damage.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged, heldAmount } from "../../core/state.ts";
import { settle } from "../../engine/machine.ts";
import { holds } from "../../interpret/conditions.ts";
import { putOnStage } from "../../quest/quest.ts";
import type { PlayerIntent } from "../../engine/reduce.ts";
import { idOf, legalIntents, opened, resolveRecords, run, send, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { CHAMPION, STRAIGHT, TURN, circuit, damageOn, decided, discarded, stageOf, stepsOf as steps, table, withProgress, type Made } from "../../../../test/scenarios/challenge-of-the-wainriders/lines-kit.ts";

describe("a race stage defeated: the racing test, then The Challengers advances, then the excess is placed (22075:B:2, vom.racing-x-tests-example)", () => {
  it("excess progress that fills the next stage defeats it too, in the same quest phase, with one more result needed", () => {
    // Stage 1 has 4 quest points and 9 progress: 5 go on stage 2 (4 points), which is defeated at once; its test needs 2 results with one stage done.
    const made = table({ deck: [STRAIGHT, STRAIGHT, "22069", "22069", "22069"] });
    // The two tests are asked one after the other; the second discards the next two cards, both STRAIGHT, which pass 2.
    const after = decided(made, settle(withProgress(circuit(made), 9), made.ctx, []));
    expect([stageOf(after), steps(after, "22065"), heldAmount(after, "table", "circuitDoneRound"), after.cards[after.questStage ?? ""]?.progress]).toEqual(["22077", 2, 2, 1]);
    expect(discarded(after)).toHaveLength(4);
  });

  it("with no ready character the test is failed with X at 0 and no card is discarded", () => {
    const made = table({ deck: [STRAIGHT, STRAIGHT], exhaustedCards: ["dh1", "dh2", "dh3"] });
    const after = decided(made, settle(withProgress(circuit(made), 4), made.ctx, []));
    expect(flagged(after, "table", "raceFailed")).toBe(true);
    expect(discarded(after)).toEqual([]);
  });

});

describe("stage 6 and the second circuit (22080:B:2, 22065:A:2)", () => {
  it("passing the test at stage 6 is a lap: The Challengers goes back to stage 1", () => {
    const made = table({ deck: [TURN, "22069"] });
    const after = decided(made, settle(withProgress(circuit(made, 5), 5), made.ctx, []));
    expect([stageOf(after), steps(after, "22065"), after.stageCleared]).toEqual(["22075", 6, false]);
  });

  it("progress alone never wins: a full race stage stays the current quest until its test has been made", () => {
    const made = table({ deck: [STRAIGHT, STRAIGHT] });
    const asked = settle(withProgress(circuit(made, 11), 9), made.ctx, []);
    expect([asked.stageCleared, stageOf(asked), asked.window?.kind]).toEqual([false, "22080", "choose"]);
  });
});

describe("The Wainriders: the damage on their stage (22064:A:1, 22064:A:2, 22065:A:2)", () => {
  it("PlaceWainridersDamage puts damage on the stage The Wainriders is at, whichever stage The Challengers is at", () => {
    const made = table();
    const placed = run(made, circuit(made, 2, 1), { verb: "PlaceWainridersDamage", amount: 3 });
    expect([damageOn(placed, "22076"), damageOn(placed, "22075"), damageOn(placed, "22077")]).toEqual([3, 0, 0]);
  });

  it("a big amount makes it advance more than once", () => {
    const made = table({ seats: 1 });
    const placed = settle(run(made, circuit(made), { verb: "PlaceWainridersDamage", amount: 9 }), made.ctx, []);
    expect([steps(placed, "22064"), damageOn(placed, "22077")]).toEqual([2, 1]);
  });

  it("a game already won is not lost by The Wainriders' damage afterwards", () => {
    const made = table();
    const won = { ...circuit(made, 0, 11), stageCleared: true };
    expect(settle(run(made, won, { verb: "PlaceWainridersDamage", amount: 4 }), made.ctx, []).lost).toBe(false);
  });

  it("RemoveWainridersDamage takes damage off their stage and never below 0", () => {
    const made = table();
    const state = run(made, circuit(made), { verb: "PlaceWainridersDamage", amount: 3 });
    expect(damageOn(run(made, state, { verb: "RemoveWainridersDamage", amount: 2 }), "22075")).toBe(1);
    expect(damageOn(run(made, state, { verb: "RemoveWainridersDamage", amount: 9 }), "22075")).toBe(0);
  });

});

describe("the condition circuit: ahead, the same stage, the last test (22066:A:3, 22067:A:2, 22069:A:1)", () => {
  const is = (state: ScenarioState, ctx: Made["ctx"], value: "ahead" | "sameStage" | "racePassed" | "raceFailed"): boolean => holds(state, { kind: "circuit", is: value }, { actor: 0, sourceId: null } as never, ctx);

  it("The Challengers is ahead once it has gone through more stages; at the same stage neither is ahead", () => {
    const made = table();
    expect([is(circuit(made), made.ctx, "ahead"), is(circuit(made), made.ctx, "sameStage")]).toEqual([false, true]);
    expect([is(circuit(made, 1), made.ctx, "ahead"), is(circuit(made, 1), made.ctx, "sameStage")]).toEqual([true, false]);
    expect([is(circuit(made, 1, 1), made.ctx, "ahead"), is(circuit(made, 1, 1), made.ctx, "sameStage")]).toEqual([false, true]);
    // A whole circuit ahead is at the same stage again, and ahead.
    expect([is(circuit(made, 6), made.ctx, "ahead"), is(circuit(made, 6), made.ctx, "sameStage")]).toEqual([true, true]);
  });

  it("nothing holds in a game with no circuit", () => {
    const made = tableFromLayout("the-city-of-ulfast", { seats: 1, stage: "22050", phase: "Quest" });
    const state = opened(made).state;
    expect((["ahead", "sameStage", "racePassed", "raceFailed"] as const).map((value) => is(state, made.ctx, value))).toEqual([false, false, false, false]);
  });
});

describe("the Race keyword (vom.race-keyword, 22075:B:1)", () => {
  it("Legolas's response (01005:response:1, QuestProgress) places no progress on a race stage, the progress of the quest resolution still goes on", () => {
    const made = tableFromLayout("challenge-of-the-wainriders", { seats: 1, stage: "22075", phase: "Quest", setAside: ["22064", "22065"], heroes: [{ code: "01005", seat: 0 }] }, { extra: ["01005"] });
    const state = circuit(made);
    const stage = idOf(state, "22075");
    // Control: the same Response without the Race keyword's stage (no circuit) shows 2 progress.
    const control = tableFromLayout("challenge-of-the-wainriders", { seats: 1, stage: "22075", phase: "Quest", heroes: [{ code: "01005", seat: 0 }] }, { extra: ["01005"] });
    const free = opened(control).state;
    const freeStage = idOf(free, "22075");
    expect(resolveRecords(free, control.ctx, "01005", "response", idOf(free, "01005")).state.cards[freeStage]?.progress).toBe(2);
    const played = resolveRecords(state, made.ctx, "01005", "response", idOf(state, "01005"));
    expect(played.state.cards[stage]?.progress).toBe(0);
    expect(played.steps.some((step) => step.kind === "progress" && step.targetId === stage)).toBe(false);
    const questing = putOnStage(state, stage, 3, 4, made.ctx.cards, [], () => false, ruleCause("rr.step-3-4"), { counted: true });
    expect(questing.cards[stage]?.progress).toBe(3);
  });

});

describe("Narrow Pass: damage on Wainrider Champion is taken off The Wainriders' stage instead (22070:A:1)", () => {
  it("the damage dealt to the indestructible Champion is offered to the Response, which removes the same amount from the stage and cancels it", () => {
    const made = table({ staging: [CHAMPION], active: "22070" });
    const state = run(made, circuit(made), { verb: "PlaceWainridersDamage", amount: 3 });
    const champion = idOf(state, CHAMPION);
    const hit = settle(placeDamage(state, champion, 2, made.ctx.cards, [], "combat", ruleCause("rr.damage")), made.ctx, []);
    expect(hit.window?.kind).toBe("response");
    expect((hit.pendingEvents ?? []).filter((event) => event.trigger === "damaged" && event.cardId === champion).map((event) => event.amount)).toEqual([2]);
    const trigger = legalIntents(hit, made.ctx).find((intent) => intent.type === "Trigger");
    expect(trigger).toBeDefined();
    const answered = send({ state: hit, steps: [] }, trigger as PlayerIntent, made.ctx).state;
    expect([answered.cards[champion]?.damage, answered.cards[idOf(answered, "22075")]?.damage]).toEqual([0, 1]);
    // The Champion took no damage, so no "took damage" event for it is left in the queue.
    expect((answered.pendingEvents ?? []).filter((event) => event.trigger === "damaged" && event.cardId === champion && (event.amount ?? 0) > 0)).toEqual([]);
  });
});
