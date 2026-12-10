// Rules: vom.the-circuit, vom.race-keyword, vom.racing-x-tests, vom.racing-x-tests-example, rr.forced, rr.damage, rr.staging-area, rr.engaged (data/rules/entries.json).
// The circuit, the objectives, the Champion and the six race stages of Challenge of the Wainriders, each as a test titled with its printed line: 22064:A:1, 22064:A:2, 22065:A:1, 22065:A:2, 22066:A:1, 22066:A:2, 22066:A:3, 22075:A:1, 22075:B:1,
// 22075:B:2, 22076:B:1, 22076:B:2, 22077:B:1, 22077:B:2, 22078:B:1, 22078:B:2, 22079:B:1, 22079:B:2, 22080:B:1, 22080:B:2. Each runs on the records and again without them (test/harness/line-spec.ts); the cards are in lines-cards.test.ts.
import { describe, expect } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { consideredEngagedSeats } from "../../../rules/core/engaged.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { flagged, heldAmount } from "../../../rules/core/state.ts";
import { effectCause, ruleCause } from "../../../rules/core/cause.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { drive, idOf, opened, resolveRecords, run, where } from "../../../../test/harness/scene-kit.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { putOnStage } from "../../../rules/quest/quest.ts";
import { CHAMPION, NO_MARK, STAGES, STRAIGHT, TURN, circuit, damageOn, decided, defeated, discarded, done, stageOf, stepsOf, table, withProgress } from "../../../../test/scenarios/challenge-of-the-wainriders/lines-kit.ts";

describe("22064 The Wainriders and 22065 The Challengers", () => {
  lineSpec("22064:A:1", "at damage equal to its quest points the objective advances, the damage leaves the stage and the excess goes on the next one", (effects) => {
    const made = table({ seats: 2 }, effects);
    const state = circuit(made);
    const placed = settle(run(made, state, { verb: "PlaceWainridersDamage", amount: 10 }), made.ctx, []);
    expect([stepsOf(placed, "22064"), damageOn(placed, "22075"), damageOn(placed, "22076")]).toEqual([1, 0, 2]);
    const short = settle(run(made, state, { verb: "PlaceWainridersDamage", amount: 7 }), made.ctx, []);
    expect([stepsOf(short, "22064"), damageOn(short, "22075")]).toEqual([0, 7]);
  });

  lineSpec("22064:A:2", "at the end of the quest phase X damage goes on its stage, X the Threat of each enemy in the staging area, the Champion considered engaged included", (effects) => {
    const made = table({ seats: 2, staging: ["22069", "21018", "21025", CHAMPION] }, effects);
    const state = circuit(made);
    // 2 + 2 + the Champion's 2 per player (4): a location adds nothing to X.
    const forced = resolveRecords(state, made.ctx, "22064", "forced", idOf(state, "22064"));
    expect(damageOn(forced.state, "22075") + 8 * stepsOf(forced.state, "22064")).toBe(8);
  });

  lineSpec("22064:A:2", "the end of the quest phase is what triggers it, and no other phase", (effects) => {
    const made = table({ seats: 1, staging: ["22069"] }, effects);
    const quest = drive(made, opened(made, circuit(made)), (state) => state.phase !== "Quest");
    expect(quest.state.phase).not.toBe("Quest");
    expect(damageOn(quest.state, "22075")).toBe(2);
  });

  lineSpec("22065:A:1", "when the players defeat a race stage The Challengers advances to the next stage of the circuit", (effects) => {
    const made = table({ deck: [STRAIGHT, NO_MARK, "22069"] }, effects);
    const { after } = defeated(made, 0, 6);
    expect([stageOf(after), stepsOf(after, "22065")]).toEqual(["22076", 1]);
  });

  lineSpec("22065:A:2", "two circuits of The Challengers win the game; two of The Wainriders lose it", (effects) => {
    const made = table({ deck: [TURN, "22069"] }, effects);
    const won = defeated({ ...made, state: circuit(made, 11, 3) }, 11, 4);
    expect([won.after.stageCleared, won.after.lost]).toEqual([true, false]);
    const lost = settle(run(made, circuit(made, 0, 11), { verb: "PlaceWainridersDamage", amount: 4 }), made.ctx, []);
    expect([lost.lost, lost.stageCleared]).toEqual([true, false]);
    const ahead = settle(run(made, circuit(made, 4, 5), { verb: "PlaceWainridersDamage", amount: 4 }), made.ctx, []);
    expect([ahead.lost, ahead.stageCleared]).toEqual([false, false]);
  });
});

describe("22066 Wainrider Champion", () => {
  lineSpec("22066:A:1", "X is 2 per player: its Threat and Defense, and it is Indestructible", (effects) => {
    for (const seats of [1, 2] as const) {
      const made = table({ seats, staging: [CHAMPION] }, effects);
      const state = circuit(made);
      const champion = state.cards[idOf(state, CHAMPION)]!;
      expect([modifiedStat(state, champion, "threat", made.ctx.cards), modifiedStat(state, champion, "defense", made.ctx.cards)]).toEqual([2 * seats, 2 * seats]);
    }
    expect(table({ staging: [CHAMPION] }, effects).ctx.cards.get(CHAMPION)?.keywords.indestructible).toBe(true);
  });

  lineSpec("22066:A:2", "it cannot leave the staging area and is immune to player card effects", (effects) => {
    const made = table({ staging: [CHAMPION] }, effects);
    const state = circuit(made);
    expect(flagged(state, idOf(state, CHAMPION), "cannotLeaveStaging")).toBe(true);
    expect(made.ctx.cards.get(CHAMPION)?.keywords.immuneToPlayerCardEffects).toBe(true);
  });

  lineSpec("22066:A:3", "it is considered engaged with each player only while The Challengers is at The Wainriders' stage, still adds its Threat then and each player may attack it", (effects) => {
    const made = table({ seats: 2, staging: [CHAMPION] }, effects);
    const same = circuit(made);
    expect(consideredEngagedSeats(same, idOf(same, CHAMPION), [0, 1])).toEqual([0, 1]);
    expect([flagged(same, idOf(same, CHAMPION), "noThreatContribution"), flagged(same, idOf(same, CHAMPION), "attackableByAny")]).toEqual([false, true]);
    const apart = circuit(made, 1);
    expect(consideredEngagedSeats(apart, idOf(apart, CHAMPION), [0, 1])).toEqual([]);
    expect(flagged(apart, idOf(apart, CHAMPION), "noThreatContribution")).toBe(false);
  });

  lineSpec("22066:A:3", "a real combat phase: it attacks the player it is considered engaged with and stays in the staging area", (effects) => {
    const made = table({ staging: [CHAMPION], phase: "Combat" }, effects);
    const played = drive(made, opened(made, circuit(made)), (state) => state.phase !== "Combat" || state.round > 1);
    const attacks = played.steps.filter((step) => step.kind === "attack" && step.side === "enemy");
    expect(attacks.map((step) => (step.kind === "attack" ? step.enemyId : ""))).toEqual([idOf(played.state, CHAMPION)]);
    expect(where(played.state, CHAMPION)).toBe("staging");
  });
});

describe("22075:A:1 the Setup", () => {
  lineSpec("22075:A:1", "the circuit is built, both objectives enter the staging area at the first stage and each other player adds 1 different location", (effects) => {
    const made = table({ seats: 2, deck: ["21025", "22070", "22072"] }, effects);
    const state = opened(made).state;
    const set = resolveRecords(state, made.ctx, "22075", "setup", idOf(state, "22075"));
    expect(flagged(set.state, "table", "circuit")).toBe(true);
    expect([where(set.state, "22064"), where(set.state, "22065"), stepsOf(set.state, "22064"), stepsOf(set.state, "22065")]).toEqual(["staging", "staging", 0, 0]);
    expect(STAGES.map((code) => heldAmount(set.state, idOf(set.state, code), "circuitStage"))).toEqual([1, 2, 3, 4, 5, 6]);
    expect(["21025", "22070", "22072"].filter((code) => where(set.state, code) === "staging")).toHaveLength(1);
  });
});

/** "Race. This stage gets +4 quest points per player" of the stage at `index`: the points, the Race keyword's bar on player cards, and a stage the quest never advances. */
function raceLine(code: string, index: number, effects: readonly Effect[]): void {
  const made = table({ seats: 2 }, effects);
  const state = circuit(made, index);
  const stage = idOf(state, code);
  expect(stageOf(state)).toBe(code);
  expect([heldAmount(state, stage, "questPoints"), flagged(state, stage, "race")]).toEqual([8, true]);
  const barred = (cause: Parameters<typeof putOnStage>[7]): number | undefined => putOnStage(state, stage, 2, 8, made.ctx.cards, [], () => false, cause, { counted: false }).cards[stage]?.progress;
  expect(barred(effectCause({ id: "dh1:action:1", cardCode: "dh1", lines: ["dh1:A:1"], timing: "action", instructions: [] }))).toBe(0);
  expect(barred(ruleCause("rr.step-3-4"))).toBe(2);
  // Progress beyond the points stays on the stage: the quest never advances it.
  const full = settle(withProgress({ ...state, phase: "Travel" }, 20), made.ctx, []);
  expect([stageOf(full), full.cards[stage]?.progress]).toEqual([code, 20]);
}

describe("the Race keyword of the six stages", () => {
  lineSpec("22075:B:1", "Race: +4 quest points per player, no progress from player card effects, never advanced by the quest", (effects) => raceLine("22075", 0, effects));
  lineSpec("22076:B:1", "Race: +4 quest points per player, no progress from player card effects, never advanced by the quest", (effects) => raceLine("22076", 1, effects));
  lineSpec("22077:B:1", "Race: +4 quest points per player, no progress from player card effects, never advanced by the quest", (effects) => raceLine("22077", 2, effects));
  lineSpec("22078:B:1", "Race: +4 quest points per player, no progress from player card effects, never advanced by the quest", (effects) => raceLine("22078", 3, effects));
  lineSpec("22079:B:1", "Race: +4 quest points per player, no progress from player card effects, never advanced by the quest", (effects) => raceLine("22079", 4, effects));
  lineSpec("22080:B:1", "Race: +4 quest points per player, no progress from player card effects, never advanced by the quest", (effects) => raceLine("22080", 5, effects));

  lineSpec("22075:B:1", "a stage defeated this phase stays in play and loses all its progress at the end of the phase, the current stage keeps its own", (effects) => {
    const made = table({ deck: [STRAIGHT, "22069"] }, effects);
    const { after } = defeated(made, 0, 6);
    expect(after.cards[idOf(after, "22075")]?.progress).toBe(6);
    const later = settle({ ...after, phase: "Travel" }, made.ctx, []);
    expect([later.cards[idOf(after, "22075")]?.progress, later.cards[later.questStage ?? ""]?.progress]).toEqual([0, 2]);
  });
});

describe("22075:B:2 and the stages' racing tests", () => {
  lineSpec("22075:B:2", "the test comes first (the first player chooses who makes it), then The Challengers advances, then the excess goes on the next stage", (effects) => {
    const made = table({ deck: [STRAIGHT, NO_MARK, "22069"] }, effects);
    const { asked, after } = defeated(made, 0, 6);
    expect(asked.window?.kind).toBe("choose");
    expect(stepsOf(asked, "22065")).toBe(0);
    expect(discarded(after)).toEqual([STRAIGHT, NO_MARK]);
    expect([stageOf(after), after.cards[after.questStage ?? ""]?.progress, stepsOf(after, "22065"), heldAmount(after, "table", "circuitDoneRound")]).toEqual(["22076", 2, 1, 1]);
  });

  lineSpec("22075:B:2", "a failed test still defeats the stage but drops the excess, and each player discards 1 random card from his hand", (effects) => {
    const made = table({ deck: [NO_MARK, "21018", "22069"], hand: ["f0", "f3"] }, effects);
    const { after } = defeated(made, 0, 6);
    expect([stageOf(after), after.cards[after.questStage ?? ""]?.progress, stepsOf(after, "22065"), after.seats[0]?.hand.length]).toEqual(["22076", 0, 1, 1]);
  });

  lineSpec("22075:B:2", "the stages completed this round leave out the stage being defeated: stage 1 needs 1 result, stage 2 after it 2", (effects) => {
    const one = table({ deck: [STRAIGHT, NO_MARK, "22069"] }, effects);
    expect(flagged(defeated(one, 0, 4).after, "table", "racePassed")).toBe(true);
    const short = table({ deck: [STRAIGHT, NO_MARK, "22069"] }, effects);
    expect(flagged(decided(short, settle(withProgress(done(circuit(short, 1), 1), 4), short.ctx, [])), "table", "raceFailed")).toBe(true);
    const enough = table({ deck: [STRAIGHT, "22069"] }, effects);
    expect(flagged(decided(enough, settle(withProgress(done(circuit(enough, 1), 1), 4), enough.ctx, [])), "table", "racePassed")).toBe(true);
  });

  lineSpec("22077:B:2", "stage 3 defeated at once after stage 2 in a round needs 2 TURN (vom.racing-x-tests-example)", (effects) => {
    const short = table({ deck: [STRAIGHT, NO_MARK, TURN, NO_MARK, "22069", "22069"] }, effects);
    const failed = decided(short, decided(short, settle(withProgress(circuit(short, 1), 8), short.ctx, [])));
    expect([stepsOf(failed, "22065"), heldAmount(failed, "table", "circuitDoneRound"), flagged(failed, "table", "raceFailed")]).toEqual([3, 2, true]);
    const enough = table({ deck: [STRAIGHT, NO_MARK, TURN, TURN, "22069", "22069"] }, effects);
    const passed = decided(enough, decided(enough, settle(withProgress(circuit(enough, 1), 8), enough.ctx, [])));
    expect(flagged(passed, "table", "racePassed")).toBe(true);
  });

  lineSpec("22075:B:2", "a WILD result counts as STRAIGHT and as TURN and a card with no mark as neither", (effects) => {
    const wild = table({ deck: ["220730", NO_MARK] }, effects);
    expect(flagged(defeated(wild, 0, 4).after, "table", "racePassed")).toBe(true);
    const turn = table({ deck: [TURN, NO_MARK] }, effects);
    expect(flagged(defeated(turn, 0, 4).after, "table", "raceFailed")).toBe(true);
    const none = table({ deck: [NO_MARK, NO_MARK] }, effects);
    expect(flagged(defeated(none, 0, 4).after, "table", "raceFailed")).toBe(true);
  });

  lineSpec("22075:B:2", "a stage is defeated in the quest phase only", (effects) => {
    const made = table({ deck: [STRAIGHT, STRAIGHT], phase: "Travel" }, effects);
    const idle = settle(withProgress(circuit(made), 6), made.ctx, []);
    expect([idle.window?.kind === "choose", stepsOf(idle, "22065")]).toEqual([false, 0]);
    const quest = settle(withProgress(circuit(table({ deck: [STRAIGHT, STRAIGHT] }, effects)), 6), made.ctx, []);
    expect(quest.window?.kind).toBe("choose");
  });

  lineSpec("22076:B:2", "failing the Attack STRAIGHT test deals 1 damage to each character", (effects) => {
    const failed = defeated(table({ deck: [NO_MARK, "21018", "22069"] }, effects), 1, 4).after;
    expect([failed.cards[idOf(failed, "dh1")]?.damage, failed.cards[idOf(failed, "dh2")]?.damage, stageOf(failed)]).toEqual([1, 1, "22077"]);
    const passed = defeated(table({ deck: [STRAIGHT, NO_MARK, "22069"] }, effects), 1, 4).after;
    expect([passed.cards[idOf(passed, "dh1")]?.damage, flagged(passed, "table", "racePassed")]).toEqual([0, true]);
  });

  lineSpec("22077:B:2", "failing the Willpower TURN test makes each player discard an ally he controls, and a player with none discards nothing", (effects) => {
    const withAlly = table({ deck: [NO_MARK, "21018", "22069"], play: ["ally"] }, effects);
    const failed = defeated(withAlly, 2, 4).after;
    expect([where(failed, "ally"), stageOf(failed)]).toEqual(["discard", "22078"]);
    const none = defeated(table({ deck: [NO_MARK, "21018", "22069"] }, effects), 2, 4).after;
    expect([flagged(none, "table", "raceFailed"), stepsOf(none, "22065")]).toEqual([true, 3]);
    const passed = defeated(table({ deck: [TURN, NO_MARK, "22069"], play: ["ally"] }, effects), 2, 4).after;
    expect(where(passed, "ally")).toBe("play");
  });

  lineSpec("22078:B:2", "failing the Defense STRAIGHT test reveals the top card of the encounter deck (2 with 3 or more players)", (effects) => {
    const failed = defeated(table({ deck: [NO_MARK, "21018", "22069", "22068"] }, effects), 3, 4).after;
    expect([where(failed, "22069"), where(failed, "22068")]).toEqual(["staging", "encounterDeck"]);
    const passed = defeated(table({ deck: [STRAIGHT, NO_MARK, "22069"] }, effects), 3, 4).after;
    expect(where(passed, "22069")).toBe("encounterDeck");
  });

  lineSpec("22079:B:2", "failing the Willpower STRAIGHT test places 2 damage per player on The Wainriders' stage", (effects) => {
    const failed = defeated(table({ deck: [NO_MARK, "21018", "22069"] }, effects), 4, 4).after;
    expect([damageOn(failed, "22075"), stageOf(failed)]).toEqual([2, "22080"]);
    const passed = defeated(table({ deck: [STRAIGHT, NO_MARK, "22069"] }, effects), 4, 4).after;
    expect(damageOn(passed, "22075")).toBe(0);
  });

  lineSpec("22080:B:2", "failing the Attack TURN test: the stage is not defeated, its progress is discarded, The Challengers stays and nothing is won", (effects) => {
    const failed = defeated(table({ deck: [NO_MARK, "21018", "22069"] }, effects), 5, 9).after;
    expect([stageOf(failed), failed.cards[failed.questStage ?? ""]?.progress, stepsOf(failed, "22065"), failed.stageCleared, heldAmount(failed, "table", "circuitDoneRound")]).toEqual(["22080", 0, 5, false, 0]);
    const lap = defeated(table({ deck: [TURN, NO_MARK, "22069"] }, effects), 5, 5).after;
    expect([stageOf(lap), stepsOf(lap, "22065"), lap.stageCleared]).toEqual(["22075", 6, false]);
  });

  lineSpec("22080:B:2", "at stage 6 of the second circuit a failed test is no win (the stage is not defeated) and a passed one wins at once", (effects) => {
    const failed = defeated(table({ deck: [NO_MARK, NO_MARK, "22069"] }, effects), 11, 9).after;
    expect([failed.stageCleared, stepsOf(failed, "22065"), stageOf(failed)]).toEqual([false, 11, "22080"]);
    const won = defeated(table({ deck: [TURN, "22069"] }, effects), 11, 4).after;
    expect([won.stageCleared, stepsOf(won, "22065")]).toEqual([true, 12]);
  });
});
