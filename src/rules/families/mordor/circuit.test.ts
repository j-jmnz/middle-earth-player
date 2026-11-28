// Rules: vom.the-circuit, vom.race-keyword, vom.racing-x-tests, vom.racing-x-tests-example, rr.damage, rr.staging-area (data/rules/entries.json); ledger lines 22064:A:1, 22064:A:2, 22065:A:1, 22065:A:2, 22066:A:3, 22070:A:1, 22072:A:1, 22075:B:1, 22075:B:2, 22080:B:2.
// The circuit of Challenge of the Wainriders, each piece on a table of the scenario: the circuit and its objectives, a race stage defeated (the racing test first, then The Challengers advances and the excess is placed), a failed test, stage 6, the second circuit, the damage on The
// Wainriders' stage, the Race keyword's bars, and the pieces the cards read (ahead, the same stage, the staged enemies' Threat).
import { describe, expect, it } from "vitest";

import { effectCause, ruleCause } from "../../core/cause.ts";
import { placeDamage } from "../../core/damage.ts";
import { consideredEngagedSeats } from "../../core/engaged.ts";
import { modifiedStat } from "../../core/keywords.ts";
import type { Modifier, ScenarioState } from "../../core/state.ts";
import { flagged, heldAmount, updateCard } from "../../core/state.ts";
import { settle } from "../../engine/machine.ts";
import { frameScope, resolveAmount } from "../../interpret/amounts.ts";
import { holds } from "../../interpret/conditions.ts";
import { syncConstants } from "../../interpret/constants.ts";
import { putOnStage } from "../../quest/quest.ts";
import type { PlayerIntent } from "../../engine/reduce.ts";
import { answer, idOf, legalIntents, opened, resolveRecords, run, send, tableFromLayout, where, type Layout } from "../../../../test/harness/scene-kit.ts";

const STAGES = ["22075", "22076", "22077", "22078", "22079", "22080"] as const;
const CHAMPION = "22066";
const STRAIGHT = "22068";
const TURN = "22067";
const NO_MARK = "21017";
const table = (layout: Layout = {}, extra: readonly string[] = []) => tableFromLayout("challenge-of-the-wainriders", { seats: 1, stage: "22075", phase: "Quest", setAside: ["22064", "22065"], ...layout }, { extra });
type Made = ReturnType<typeof table>;

/** The circuit as the Setup builds it, with The Challengers at `challengers` steps and The Wainriders at `wainriders` (the quest stage is the one The Challengers is at). */
function circuit(made: Made, challengers = 0, wainriders = 0): ScenarioState {
  const built = run(made, run(made, opened(made).state, { verb: "BuildCircuit" }), { verb: "PlaceCircuitObjectives", codes: ["22064", "22065"] });
  const held = (code: string, amount: number): Modifier => ({ instanceId: idOf(built, code), sourceId: idOf(built, code), stat: "circuitSteps", amount, until: "endOfGame" });
  const modifiers = [...built.modifiers, ...(challengers > 0 ? [held("22065", challengers)] : []), ...(wainriders > 0 ? [held("22064", wainriders)] : [])];
  const at = idOf(built, STAGES[challengers % 6] ?? "22075");
  const from = built.questStage ?? "";
  const swapped = at === from ? built : { ...built, questStage: at, questDeck: [...built.questDeck.filter((id) => id !== at), from], cards: { ...built.cards, [from]: { ...built.cards[from]!, zone: "questDeck" as const }, [at]: { ...built.cards[at]!, zone: "questStage" as const, face: "B" as const } } };
  return settle(syncConstants({ ...swapped, modifiers }, made.ctx), made.ctx, []);
}
const withProgress = (state: ScenarioState, progress: number): ScenarioState => updateCard(state, state.questStage ?? "", { progress });
const steps = (state: ScenarioState, code: "22064" | "22065"): number => heldAmount(state, idOf(state, code), "circuitSteps");
const stageOf = (state: ScenarioState): string | undefined => state.cards[state.questStage ?? ""]?.code;
const decided = (made: Made, state: ScenarioState): ScenarioState => answer({ state, steps: [] }, made.ctx).state;
const discarded = (state: ScenarioState): string[] => state.encounterDiscard.map((id) => state.cards[id]?.code ?? "");
const done = (state: ScenarioState, amount: number): ScenarioState => ({ ...state, modifiers: [...state.modifiers, { instanceId: "table", sourceId: "table", stat: "circuitDoneRound", amount, until: "endOfRound" }] });

describe("BuildCircuit and PlaceCircuitObjectives: the Setup of 22075 (22075:A:1)", () => {
  it("each stage holds its place in the circuit, the table holds the circuit and the objectives enter the staging area at no steps", () => {
    const state = circuit(table());
    expect(flagged(state, "table", "circuit")).toBe(true);
    expect(STAGES.map((code) => heldAmount(state, idOf(state, code), "circuitStage"))).toEqual([1, 2, 3, 4, 5, 6]);
    expect([where(state, "22064"), where(state, "22065")]).toEqual(["staging", "staging"]);
    expect([steps(state, "22064"), steps(state, "22065")]).toEqual([0, 0]);
    expect(stageOf(state)).toBe("22075");
  });

  it("a stage is a race stage that gets 4 quest points per player and is not advanced by the quest (22075:B:1)", () => {
    const state = circuit(table({ seats: 2 }));
    expect(flagged(state, idOf(state, "22075"), "race")).toBe(true);
    expect(heldAmount(state, idOf(state, "22075"), "questPoints")).toBe(8);
  });
});

describe("a race stage defeated: the racing test, then The Challengers advances, then the excess is placed (22075:B:2, vom.racing-x-tests-example)", () => {
  it("passing the test: the excess goes on the next stage, The Challengers is one step on and one stage is done this round", () => {
    const made = table({ deck: [STRAIGHT, NO_MARK, "22069"] });
    const asked = settle(withProgress(circuit(made), 6), made.ctx, []);
    // The first player chooses the character who makes the test: the engine fixed the order, so the test is what is asked first and The Challengers has not moved yet.
    expect(asked.window?.kind).toBe("choose");
    expect(steps(asked, "22065")).toBe(0);
    const after = decided(made, asked);
    expect(discarded(after)).toEqual([STRAIGHT, NO_MARK]);
    expect(flagged(after, "table", "racePassed")).toBe(true);
    expect([stageOf(after), after.cards[after.questStage ?? ""]?.progress, steps(after, "22065"), heldAmount(after, "table", "circuitDoneRound")]).toEqual(["22076", 2, 1, 1]);
    // The stage defeated stays out of the current quest with its progress until the quest phase ends.
    expect(after.cards[idOf(after, "22075")]).toMatchObject({ zone: "questDeck", progress: 6 });
  });

  it("failing the test: the stage is still defeated and The Challengers advances, the excess is dropped and the failure effect applies (a random card of each hand)", () => {
    const made = table({ deck: [NO_MARK, "21018", "22069"], hand: ["f0"] });
    const after = decided(made, settle(withProgress(circuit(made), 6), made.ctx, []));
    expect(flagged(after, "table", "raceFailed")).toBe(true);
    expect([stageOf(after), after.cards[after.questStage ?? ""]?.progress, steps(after, "22065")]).toEqual(["22076", 0, 1]);
    expect(after.seats[0]?.hand).toEqual([]);
  });

  it("a WILD result counts as a STRAIGHT and as a TURN, and a card with no mark counts for neither", () => {
    const wild = table({ deck: ["220730", NO_MARK] });
    expect(flagged(decided(wild, settle(withProgress(circuit(wild), 4), wild.ctx, [])), "table", "racePassed")).toBe(true);
    // Stage 1 asks for STRAIGHT results: a TURN result is none; stage 3 asks for TURN ones.
    const turn = table({ deck: [TURN, NO_MARK] });
    expect(flagged(decided(turn, settle(withProgress(circuit(turn), 4), turn.ctx, [])), "table", "raceFailed")).toBe(true);
    const third = table({ deck: [TURN, NO_MARK] });
    expect(flagged(decided(third, settle(withProgress(circuit(third, 2), 4), third.ctx, [])), "table", "racePassed")).toBe(true);
    const none = table({ deck: [NO_MARK, NO_MARK] });
    expect(flagged(decided(none, settle(withProgress(circuit(none), 4), none.ctx, [])), "table", "raceFailed")).toBe(true);
  });

  it("each stage completed this round needs one more result: at the second stage of a round 1 STRAIGHT is not enough and 2 pass", () => {
    const short = table({ deck: [STRAIGHT, NO_MARK, "22069"] });
    expect(flagged(decided(short, settle(withProgress(done(circuit(short, 1), 1), 4), short.ctx, [])), "table", "raceFailed")).toBe(true);
    const enough = table({ deck: [STRAIGHT, "22069"] });
    expect(flagged(decided(enough, settle(withProgress(done(circuit(enough, 1), 1), 4), enough.ctx, [])), "table", "racePassed")).toBe(true);
  });

  it("excess progress that fills the next stage defeats it too, in the same quest phase, with one more result needed", () => {
    // Stage 1 has 4 quest points and 9 progress: 5 go on stage 2 (4 points), which is defeated at once; its test needs 2 results with one stage done.
    const made = table({ deck: [STRAIGHT, STRAIGHT, "22069", "22069", "22069"] });
    // The two tests are asked one after the other; the second discards the next two cards, both STRAIGHT, which pass 2.
    const after = decided(made, settle(withProgress(circuit(made), 9), made.ctx, []));
    expect([stageOf(after), steps(after, "22065"), heldAmount(after, "table", "circuitDoneRound"), after.cards[after.questStage ?? ""]?.progress]).toEqual(["22077", 2, 2, 1]);
    expect(discarded(after)).toHaveLength(4);
  });

  it("the stage being defeated is not counted: stage 3 after stage 2 in a round needs 2 TURN, 1 is not enough (vom.racing-x-tests-example)", () => {
    // Stage 2 (STRAIGHT, 1 result) passes with 4 progress to spare, which fills stage 3 (4 points): it is defeated at once with 1 stage done, so it needs 2 TURN.
    const short = table({ deck: [STRAIGHT, NO_MARK, TURN, NO_MARK, "22069", "22069"] });
    const failed = decided(short, decided(short, settle(withProgress(circuit(short, 1), 8), short.ctx, [])));
    expect([steps(failed, "22065"), heldAmount(failed, "table", "circuitDoneRound"), flagged(failed, "table", "raceFailed")]).toEqual([3, 2, true]);
    const enough = table({ deck: [STRAIGHT, NO_MARK, TURN, TURN, "22069", "22069"] });
    const passed = decided(enough, decided(enough, settle(withProgress(circuit(enough, 1), 8), enough.ctx, [])));
    expect([steps(passed, "22065"), flagged(passed, "table", "racePassed")]).toEqual([3, true]);
  });

  it("with no ready character the test is failed with X at 0 and no card is discarded", () => {
    const made = table({ deck: [STRAIGHT, STRAIGHT], exhaustedCards: ["dh1", "dh2", "dh3"] });
    const after = decided(made, settle(withProgress(circuit(made), 4), made.ctx, []));
    expect(flagged(after, "table", "raceFailed")).toBe(true);
    expect(discarded(after)).toEqual([]);
  });

  it("the stage is defeated in the quest phase only: nothing is asked in another phase", () => {
    const made = table({ deck: [STRAIGHT, STRAIGHT], phase: "Travel" });
    const idle = settle(withProgress(circuit(made), 6), made.ctx, []);
    expect(idle.window?.kind).not.toBe("choose");
    expect(steps(idle, "22065")).toBe(0);
  });
});

describe("stage 6 and the second circuit (22080:B:2, 22065:A:2)", () => {
  it("failing the test at stage 6: the stage is not defeated, its progress is discarded and The Challengers stays", () => {
    const made = table({ deck: [NO_MARK, "21018", "22069"] });
    const after = decided(made, settle(withProgress(circuit(made, 5), 9), made.ctx, []));
    expect(flagged(after, "table", "raceFailed")).toBe(true);
    expect([stageOf(after), after.cards[after.questStage ?? ""]?.progress, steps(after, "22065"), after.stageCleared]).toEqual(["22080", 0, 5, false]);
    expect(heldAmount(after, "table", "circuitDoneRound")).toBe(0);
  });

  it("passing the test at stage 6 is a lap: The Challengers goes back to stage 1", () => {
    const made = table({ deck: [TURN, "22069"] });
    const after = decided(made, settle(withProgress(circuit(made, 5), 5), made.ctx, []));
    expect([stageOf(after), steps(after, "22065"), after.stageCleared]).toEqual(["22075", 6, false]);
  });

  it("defeating stage 6 of the second circuit wins the game at once, whatever The Wainriders have", () => {
    const made = table({ deck: [TURN, "22069"] });
    const state = circuit(made, 11, 3);
    expect(stageOf(state)).toBe("22080");
    const after = decided(made, settle(withProgress(state, 4), made.ctx, []));
    expect([after.stageCleared, steps(after, "22065"), after.lost]).toEqual([true, 12, false]);
  });

  it("a failed test at stage 6 of the second circuit is no win: the stage is not defeated", () => {
    const made = table({ deck: [NO_MARK, NO_MARK, "22069"] });
    const after = decided(made, settle(withProgress(circuit(made, 11), 4), made.ctx, []));
    expect([after.stageCleared, steps(after, "22065")]).toEqual([false, 11]);
  });

  it("progress alone never wins: a full race stage stays the current quest until its test has been made", () => {
    const made = table({ deck: [STRAIGHT, STRAIGHT] });
    const asked = settle(withProgress(circuit(made, 11), 9), made.ctx, []);
    expect([asked.stageCleared, stageOf(asked), asked.window?.kind]).toEqual([false, "22080", "choose"]);
  });
});

describe("The Wainriders: the damage on their stage (22064:A:1, 22064:A:2, 22065:A:2)", () => {
  const damageOn = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.damage ?? 0;

  it("PlaceWainridersDamage puts damage on the stage The Wainriders is at, whichever stage The Challengers is at", () => {
    const made = table();
    const placed = run(made, circuit(made, 2, 1), { verb: "PlaceWainridersDamage", amount: 3 });
    expect([damageOn(placed, "22076"), damageOn(placed, "22075"), damageOn(placed, "22077")]).toEqual([3, 0, 0]);
  });

  it("at the quest points (4 per player) the objective advances, the damage leaves the stage and the excess goes on the next one", () => {
    const made = table({ seats: 2 });
    const state = circuit(made);
    const placed = settle(run(made, state, { verb: "PlaceWainridersDamage", amount: 10 }), made.ctx, []);
    expect([steps(placed, "22064"), damageOn(placed, "22075"), damageOn(placed, "22076")]).toEqual([1, 0, 2]);
    const short = settle(run(made, state, { verb: "PlaceWainridersDamage", amount: 7 }), made.ctx, []);
    expect([steps(short, "22064"), damageOn(short, "22075")]).toEqual([0, 7]);
  });

  it("a big amount makes it advance more than once", () => {
    const made = table({ seats: 1 });
    const placed = settle(run(made, circuit(made), { verb: "PlaceWainridersDamage", amount: 9 }), made.ctx, []);
    expect([steps(placed, "22064"), damageOn(placed, "22077")]).toEqual([2, 1]);
  });

  it("the second circuit of The Wainriders loses the game", () => {
    const made = table();
    const lost = settle(run(made, circuit(made, 0, 11), { verb: "PlaceWainridersDamage", amount: 4 }), made.ctx, []);
    expect([lost.lost, lost.lossReason, steps(lost, "22064")]).toEqual([true, "The Wainriders completed the circuit twice", 12]);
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

  it("X is the total Threat of each enemy in the staging area: the Champion (engaged at the same stage, adding no Threat) counts, a location does not (22064:A:2)", () => {
    const made = table({ seats: 2, staging: ["21018", "22069", "21025", CHAMPION] });
    const state = circuit(made);
    const printed = (code: string): number => made.ctx.cards.get(code)?.threat ?? 0;
    const x = resolveAmount(state, { stagingEnemyThreat: true }, frameScope(state, 0, idOf(state, "22064")), made.ctx);
    const champion = state.cards[idOf(state, CHAMPION)];
    expect(flagged(state, idOf(state, CHAMPION), "noThreatContribution")).toBe(true);
    expect(champion && modifiedStat(state, champion, "threat", made.ctx.cards)).toBe(4);
    expect(x).toBe(printed("21018") + printed("22069") + 4);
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

  it("Wainrider Champion is considered engaged with each player only while The Challengers is at The Wainriders' stage, and adds no Threat then (22066:A:3)", () => {
    const made = table({ staging: [CHAMPION] });
    const same = circuit(made);
    expect(consideredEngagedSeats(same, idOf(same, CHAMPION), [0])).toEqual([0]);
    expect(flagged(same, idOf(same, CHAMPION), "noThreatContribution")).toBe(true);
    const apart = circuit(made, 1);
    expect(consideredEngagedSeats(apart, idOf(apart, CHAMPION), [0])).toEqual([]);
    expect(flagged(apart, idOf(apart, CHAMPION), "noThreatContribution")).toBe(false);
  });

  it("Veteran Wainrider cannot leave the staging area only while The Challengers is ahead (22069:A:1)", () => {
    const made = table({ staging: ["22069"] });
    const level = circuit(made);
    const ahead = circuit(made, 1);
    expect(flagged(level, idOf(level, "22069"), "cannotLeaveStaging")).toBe(false);
    expect(flagged(ahead, idOf(ahead, "22069"), "cannotLeaveStaging")).toBe(true);
  });
});

describe("the Race keyword (vom.race-keyword, 22075:B:1)", () => {
  const cause = (code: string) => effectCause({ id: `${code}:action:1`, cardCode: code, lines: [`${code}:A:1`], timing: "action", instructions: [] });

  it("a player card's effect places no progress on a race stage, a rule or an encounter card's effect does", () => {
    const made = table();
    const state = circuit(made);
    const stage = idOf(state, "22075");
    const onStage = (why: ReturnType<typeof cause>): number | undefined => putOnStage(state, stage, 2, 4, made.ctx.cards, [], () => false, why, { counted: false }).cards[stage]?.progress;
    expect(onStage(cause("dh1"))).toBe(0);
    expect(onStage(cause("21017"))).toBe(2);
    expect(onStage(ruleCause("rr.step-3-4"))).toBe(2);
  });

  it("Legolas's response (01005:response:1, QuestProgress) places no progress on a race stage, the progress of the quest resolution still goes on", () => {
    const made = table({ heroes: [{ code: "01005", seat: 0 }] }, ["01005"]);
    const state = circuit(made);
    const stage = idOf(state, "22075");
    const played = resolveRecords(state, made.ctx, "01005", "response", idOf(state, "01005"));
    expect(played.state.cards[stage]?.progress).toBe(0);
    expect(played.steps.some((step) => step.kind === "progress" && step.targetId === stage)).toBe(false);
    const questing = putOnStage(state, stage, 3, 4, made.ctx.cards, [], () => false, ruleCause("rr.step-3-4"), { counted: true });
    expect(questing.cards[stage]?.progress).toBe(3);
  });

  it("the stage takes progress beyond its quest points without advancing, the excess waiting for the test", () => {
    const made = table();
    const state = circuit(made);
    const placed = putOnStage(state, idOf(state, "22075"), 9, 4, made.ctx.cards, [], () => false, ruleCause("rr.step-3-4"), { counted: false });
    expect([placed.cards[idOf(state, "22075")]?.progress, stageOf(placed)]).toEqual([9, "22075"]);
  });

  it("the progress of a stage defeated this round is removed once the quest phase is over", () => {
    const made = table({ deck: [STRAIGHT, "22069"] });
    const after = decided(made, settle(withProgress(circuit(made), 6), made.ctx, []));
    expect(after.cards[idOf(after, "22075")]?.progress).toBe(6);
    const later = settle({ ...after, phase: "Travel" }, made.ctx, []);
    expect(later.cards[idOf(after, "22075")]?.progress).toBe(0);
    expect(later.cards[later.questStage ?? ""]?.progress).toBe(2);
  });
});

describe("Narrow Pass: damage on Wainrider Champion is taken off The Wainriders' stage instead (22070:A:1)", () => {
  it("the damage dealt to the indestructible Champion is offered to the Response, which removes the same amount from the stage and cancels it", () => {
    const made = table({ staging: [CHAMPION], active: "22070" });
    const state = run(made, circuit(made), { verb: "PlaceWainridersDamage", amount: 3 });
    const champion = idOf(state, CHAMPION);
    const hit = settle(placeDamage(state, champion, 2, made.ctx.cards, [], "combat", ruleCause("rr.damage")), made.ctx, []);
    expect(hit.window?.kind).toBe("response");
    const trigger = legalIntents(hit, made.ctx).find((intent) => intent.type === "Trigger");
    expect(trigger).toBeDefined();
    const answered = send({ state: hit, steps: [] }, trigger as PlayerIntent, made.ctx).state;
    expect([answered.cards[champion]?.damage, answered.cards[idOf(answered, "22075")]?.damage]).toEqual([0, 1]);
  });
});
