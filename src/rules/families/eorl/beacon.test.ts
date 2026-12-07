import { describe, expect, it } from "vitest";

import { codesIn, engagedCodes, idOf, idsOf, legalIntents, opened, resolveRecords, run, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { attackLimitReason, defenseLimitReason } from "./limits.ts";
import { flagged, type ScenarioState } from "../../core/state.ts";
import { settle } from "../../engine/machine.ts";
import type { EngineStep } from "../../core/intents.ts";
import { verified } from "../../../../test/harness/cause-check.ts";
import { ceilingRoom } from "./ceiling.ts";

// Rules: rr.damage, rr.cancel, hrd.current-quest (data/rules/entries.json); ledger lines 300059:A:1, 300059:A:2, 300070:A:2, 300070:B:2, 300070:B:3, 300089:A:1, 300090:A:1.
// The beacon of The Battle for the Beacon: the objective Erelas Beacon (300059) takes damage from DamageBeacon, the side quest (300070) holds at most X progress and cancels damage as Defend the Beacon, and the loss waits for that Response.
const BEACON = "300059";
const QUEST = "300070";

function table(options: { damage?: number; progress?: number; defend?: boolean; seats?: 1 | 2 } = {}) {
  return tableFromLayout("the-battle-for-the-beacon", {
    seats: options.seats ?? 1,
    stage: "300088",
    phase: "Encounter",
    staging: [{ code: BEACON, damage: options.damage ?? 0 }, { code: QUEST, progress: options.progress ?? 0, ...(options.defend ? { upgraded: true as const } : {}) }],
  });
}

const damageOf = (state: ScenarioState): number => state.cards[idOf(state, BEACON)]?.damage ?? -1;
const progressOf = (state: ScenarioState): number => state.cards[idOf(state, QUEST)]?.progress ?? -1;

describe("DamageBeacon (300059:A:1)", () => {
  it("places the damage on the beacon and hit points are 2 plus 3 for each player", () => {
    const made = table();
    const after = run(made, made.state, { verb: "DamageBeacon", amount: 2 });
    expect(damageOf(after)).toBe(2);
  });

  it("does nothing while the beacon is out of play", () => {
    const made = tableFromLayout("the-battle-for-the-beacon", { stage: "300088", phase: "Encounter", staging: [{ code: QUEST }] });
    const after = run(made, made.state, { verb: "DamageBeacon", amount: 2 });
    expect(after.lost).toBeFalsy();
  });
});

describe("the loss of the beacon (300059:A:2)", () => {
  it("loses the game at once when the damage reaches its hit points and no Response can cancel it", () => {
    const made = table({ damage: 3 });
    expect(run(made, made.state, { verb: "DamageBeacon", amount: 2 }).lost).toBe(true);
  });

  it("waits for the Response of Defend the Beacon to the damage, which can cancel it", () => {
    const made = table({ damage: 3, progress: 2, defend: true });
    const after = run(made, opened(made).state, { verb: "DamageBeacon", amount: 2 });
    expect(after.lost).toBeFalsy();
    const offered = legalIntents(after, made.ctx).filter((intent) => intent.type === "Trigger");
    expect(offered.map((intent) => (intent as { effectId?: string }).effectId)).toContain("300070:response:1");
  });
});

describe("progress on the side quest (300070:A:2)", () => {
  it("places progress on a side quest with no quest points, up to X (players plus 2)", () => {
    const made = table({ progress: 2 });
    const after = run(made, made.state, { verb: "BeaconQuest", action: "placeProgress", amount: 5 });
    expect(progressOf(after)).toBeLessThanOrEqual(3);
  });
});

// 300070:A:2 "If Reclaim the Beacon has X progress on it, flip it over": a state, so it also holds when a seat leaves the game and X (2 plus 1 for each player) drops to the progress already there.
describe("Reclaim the Beacon flips at X (300070:A:2)", () => {
  const eliminated = (state: ScenarioState): ScenarioState => {
    const [first, second] = state.seats;
    return first && second ? { ...state, seats: [first, { ...second, eliminated: true }] } : state;
  };
  const faceOf = (state: ScenarioState): string | undefined => state.cards[idOf(state, QUEST)]?.face;

  it("stays while its progress is under X and flips when a seat leaves the game and X drops to it", () => {
    const made = table({ progress: 3, seats: 2 });
    const settled = settle(made.state, made.ctx, []);
    expect(faceOf(settled)).toBe(faceOf(made.state));
    const after = settle(eliminated(settled), made.ctx, []);
    expect(faceOf(after)).not.toBe(faceOf(made.state));
    expect(progressOf(after)).toBe(3);
  });

  it("names the flip in the step log, with the card's own line as its cause", () => {
    const made = table({ progress: 3, seats: 2 });
    const steps: EngineStep[] = [];
    settle(eliminated(settle(made.state, made.ctx, [])), made.ctx, steps);
    expect(steps.filter((step) => step.kind === "flipsOver")).toEqual([{ kind: "flipsOver", cardId: idOf(made.state, QUEST), cause: { effect: "300070:constant:3", line: "300070:A:2" } }]);
    expect(verified(steps.find((step) => step.kind === "flipsOver")?.cause)).toBeNull();
  });

  // Progress above the new X (reading in the scenario file, Engine notes): "cannot have more than X" stops a placement and removes nothing, so the flip keeps all of it and Defend the Beacon then holds more than X.
  it("keeps progress above the new X through the flip and places no more", () => {
    const made = table({ progress: 4, seats: 2 });
    const after = settle(eliminated(settle(made.state, made.ctx, [])), made.ctx, []);
    expect(faceOf(after)).not.toBe(faceOf(made.state));
    expect(progressOf(after)).toBe(4);
    expect(ceilingRoom(after, idOf(after, QUEST))).toBe(0);
  });

  it("does not flip Defend the Beacon", () => {
    const made = table({ progress: 3, seats: 2, defend: true });
    expect(faceOf(settle(eliminated(made.state), made.ctx, []))).toBe(faceOf(made.state));
  });
});

describe("BeaconQuest flip", () => {
  it("turns the side quest to its other face and clears its progress", () => {
    const made = table({ progress: 3 });
    const after = run(made, made.state, { verb: "BeaconQuest", action: "flip" });
    expect(progressOf(after)).toBe(0);
    expect(after.cards[idOf(after, QUEST)]?.face).not.toBe(made.state.cards[idOf(made.state, QUEST)]?.face);
  });
});

// 300034 Wild Ravager (A:1) engages a random player; the engage mark of 300037 (the next enemy engaged cannot take damage and returns after its attack).
describe("EngageRandomPlayer and MarkNextEngaged", () => {
  const enemies = () => tableFromLayout("the-battle-for-the-beacon", { stage: "300088", phase: "Encounter", staging: [{ code: BEACON }, { code: QUEST }, "300034"] });

  it("engages the enemy with a player, with no engagement check", () => {
    const made = enemies();
    const after = run(made, made.state, { verb: "EngageRandomPlayer" }, { sourceId: idOf(made.state, "300034") });
    expect(engagedCodes(after)).toContain("300034");
    expect(codesIn(after, "staging")).not.toContain("300034");
  });

  it("marks the next enemy engaged: it cannot take damage and returns to the staging area after its attack", () => {
    const made = enemies();
    const marked = run(made, made.state, { verb: "MarkNextEngaged" });
    const after = run(made, marked, { verb: "EngageRandomPlayer" }, { sourceId: idOf(made.state, "300034") });
    const id = idOf(after, "300034");
    expect(flagged(after, id, "cannotTakeDamage")).toBe(true);
    expect(flagged(after, id, "returnsAfterAttack")).toBe(true);
    const again = run(made, after, { verb: "EngageRandomPlayer" }, { sourceId: idOf(made.state, "300034") });
    expect(flagged(again, id, "returnsAfterAttack")).toBe(true);
  });

  it("marks only one enemy", () => {
    const made = tableFromLayout("the-battle-for-the-beacon", { stage: "300088", phase: "Encounter", staging: [{ code: BEACON }, { code: QUEST }, "300034", "300036"] });
    const marked = run(made, made.state, { verb: "MarkNextEngaged" });
    const one = run(made, marked, { verb: "EngageRandomPlayer" }, { sourceId: idOf(made.state, "300034") });
    const two = run(made, one, { verb: "EngageRandomPlayer" }, { sourceId: idOf(made.state, "300036") });
    expect(flagged(two, idOf(two, "300036"), "returnsAfterAttack")).toBe(false);
  });
});

// 300033 Dunland Chieftain (A:1): after it engages you a random card of your hand is discarded, then each other copy of it by title in your hand.
describe("DiscardHeldCopies", () => {
  it("discards each other copy of the discarded card from the hand", () => {
    const made = tableFromLayout("the-battle-for-the-beacon", { stage: "300088", phase: "Encounter", staging: [{ code: BEACON }, { code: QUEST }], hand: ["filler", "filler", "filler"] });
    const after = resolveRecords(made.state, made.ctx, "300033", "forced").state;
    expect(idsOf(after, "filler").filter((id) => after.cards[id]?.zone === "hand")).toHaveLength(0);
  });
});

// 300033:A:1 reads "copy of that card": the title and the card type of the discarded card, so the hero Denethor is not a copy of the ally Denethor in the hand.
describe("DiscardHeldCopies and a hero of the same title (300033:A:1)", () => {
  const denethor = () => tableFromLayout("the-battle-for-the-beacon", { stage: "300088", phase: "Encounter", staging: [{ code: BEACON }, { code: QUEST }], hand: ["06057"], play: ["06057"], heroes: ["01010"] }, { extra: ["06057", "01010"] });

  it("discards the other ally of the title from play and leaves the hero of the title in play", () => {
    const made = denethor();
    const after = resolveRecords(made.state, made.ctx, "300033", "forced").state;
    expect(after.cards[idOf(after, "01010")]?.zone).toBe("heroes");
    expect(idsOf(after, "06057").filter((id) => after.cards[id]?.zone === "discard")).toHaveLength(2);
  });
});

// 300066 Narrow Stair (A:1, A:2): one attacker and one defense for each player in each phase, counted on the seat (families/eorl/limits.ts).
describe("Narrow Stair limits", () => {
  const stair = () => tableFromLayout("the-battle-for-the-beacon", { stage: "300088", phase: "Combat", staging: [{ code: BEACON }, { code: QUEST }], play: ["dh1"] });
  const hold = (state: ScenarioState, stat: "oneAttackPerPhase" | "oneDefensePerPhase" | "attackerDeclaredThisPhase" | "defenseDeclaredThisPhase", instanceId: string): ScenarioState => ({ ...state, modifiers: [...state.modifiers, { instanceId, sourceId: "table", stat, amount: 1, until: "endOfPhase" }] });

  it("refuses a second attacker only once one was declared with Narrow Stair in play", () => {
    const made = stair();
    const hero = idOf(made.state, "dh1");
    expect(attackLimitReason(made.state, hero)).toBeNull();
    const limited = hold(made.state, "oneAttackPerPhase", "table");
    expect(attackLimitReason(limited, hero)).toBeNull();
    expect(attackLimitReason(hold(limited, "attackerDeclaredThisPhase", "seat:0"), hero)).toMatch(/Narrow Stair/);
  });

  it("refuses a second defender only once one was declared with Narrow Stair active", () => {
    const made = stair();
    const hero = idOf(made.state, "dh1");
    const limited = hold(made.state, "oneDefensePerPhase", "table");
    expect(defenseLimitReason(limited, made.cards.get("dh1")!, made.cards, hero)).toBeNull();
    expect(defenseLimitReason(hold(limited, "defenseDeclaredThisPhase", "seat:0"), made.cards.get("dh1")!, made.cards, hero)).toMatch(/Narrow Stair/);
  });
});
