// Rules: rr.engaged, rr.cannot, rr.attachment-cards, rr.shadow-effects, rr.damage, rr.modifiers (data/rules/entries.json); ledger lines 22037:A:3, 22042:A:1, 22043:A:1, 22045:A:2, 22050:B:1, 22053:B:3.
// The pieces The City of Ulfast adds to the shared engine, each on a table of the scenario: the flag `engagedByCost` (City Guard is considered engaged with each player whose threat is at or above its engagement cost), the condition `engagedByCostWithEach`, the table flag
// `engagedThreatLock`, the verb `AttachShadowToAttacker`, and the stage B damage ceiling that holds City Guard.
import { describe, expect, it } from "vitest";

import { UNATTRIBUTED } from "../../core/cause.ts";
import { placeDamage } from "../../core/damage.ts";
import { consideredEngagedSeats } from "../../core/engaged.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged, updateCard } from "../../core/state.ts";
import { dealOneShadow } from "../../interpret/interpret.ts";
import { holds } from "../../interpret/conditions.ts";
import { advanceFreed } from "../../quest/stage-reveal.ts";
import { stagingAttackers } from "../south/watcher.ts";
import { syncConstants } from "../../interpret/constants.ts";
import { idOf, opened, run, tableFromLayout, where, type Layout } from "../../../../test/harness/scene-kit.ts";

const GUARD = "22037";
const STAGES = ["22050", "22051", "22052", "22053"] as const;
const MARKET = "22043";
const ARCHWAY = "22042";
const VIGIL = "22045";
const ELITE = "22039";
const table = (layout: Layout = {}) => tableFromLayout("the-city-of-ulfast", { seats: 2, stage: "22050", phase: "Combat", staging: [GUARD], ...layout });
// The table with the stage holding `resources` (each puts City Guard's engagement cost 5 lower) and the constants read again.
const withResources = (made: ReturnType<typeof table>, state: ScenarioState, resources: number): ScenarioState => syncConstants(updateCard(state, state.questStage ?? "", { resources }), made.ctx);
const engagedSeats = (state: ScenarioState): number[] => consideredEngagedSeats(state, idOf(state, GUARD), [0, 1]);

describe("engagedByCost: City Guard is considered engaged with each player whose threat is equal to or higher than its engagement cost, read live (22037:A:3)", () => {
  it("engages the players at 45 or more at first, and lets go of a player whose threat falls below it", () => {
    const made = table({ threat: [45, 44] });
    const state = opened(made).state;
    expect(engagedSeats(state)).toEqual([0]);
    expect(engagedSeats(updateSeat(state, 1, 45))).toEqual([0, 1]);
    expect(engagedSeats(updateSeat(state, 0, 30))).toEqual([]);
    expect(where(state, GUARD)).toBe("staging");
  });

  it("each resource on the stage takes 5 off the engagement cost, and the cost is 0 at the least", () => {
    const made = table({ threat: [40, 35] });
    const state = opened(made).state;
    expect(engagedSeats(state)).toEqual([]);
    expect(engagedSeats(withResources(made, state, 1))).toEqual([0]);
    expect(engagedSeats(withResources(made, state, 2))).toEqual([0, 1]);
    const lowest = table({ threat: [0, 1] });
    expect(engagedSeats(withResources(lowest, opened(lowest).state, 12))).toEqual([0, 1]);
  });

  it("Crowded Market, the active location, puts 20 on the cost (22043:A:1)", () => {
    const made = table({ threat: [64, 65], active: MARKET });
    expect(engagedSeats(opened(made).state)).toEqual([1]);
  });

  it("an eliminated player is never engaged with it", () => {
    const made = table({ threat: [50, 50] });
    const state = opened(made).state;
    const [first, second] = state.seats;
    expect(engagedSeats({ ...state, seats: [first, { ...second, eliminated: true }] } as ScenarioState)).toEqual([0]);
  });

  it("the combat phase attacks each player it is engaged with, once, from the staging area", () => {
    const made = table({ threat: [50, 20] });
    const state = opened(made).state;
    expect(stagingAttackers(state, 0)).toEqual([idOf(state, GUARD)]);
    expect(stagingAttackers(state, 1)).toEqual([]);
  });

  it("an enemy with no such flag is never considered engaged: the flag is on City Guard alone", () => {
    const made = table({ threat: [50, 50], staging: [GUARD, ELITE] });
    const state = opened(made).state;
    expect(consideredEngagedSeats(state, idOf(state, ELITE), [0, 1])).toEqual([]);
    expect(flagged(state, idOf(state, GUARD), "engagedByCost")).toBe(true);
  });
});

describe("engagedByCostWithEach: true only while City Guard is engaged with each player, so it adds no Threat then; with some players only it stays in the staging area and adds it (22037:A:3)", () => {
  const guardCondition = (made: ReturnType<typeof table>, state: ScenarioState): boolean => holds(state, { kind: "engagedByCostWithEach" }, { actor: 0, sourceId: idOf(state, GUARD), returned: 0 }, made.ctx);
  it("holds only with every player at or above the engagement cost", () => {
    const made = table({ threat: [44, 44] });
    const state = opened(made).state;
    expect(guardCondition(made, state)).toBe(false);
    expect(flagged(state, idOf(state, GUARD), "noThreatContribution")).toBe(false);
    const some = syncConstants(updateSeat(state, 1, 46), made.ctx);
    expect(guardCondition(made, some)).toBe(false);
    expect(flagged(some, idOf(some, GUARD), "noThreatContribution")).toBe(false);
    const engaged = syncConstants(updateSeat(some, 0, 46), made.ctx);
    expect(guardCondition(made, engaged)).toBe(true);
    expect(flagged(engaged, idOf(engaged, GUARD), "noThreatContribution")).toBe(true);
  });
});

describe("engagedThreatLock: a player engaged with City Guard cannot reduce his threat (22042:A:1)", () => {
  it("the engaged player's threat stays, the other player's falls", () => {
    const made = table({ threat: [50, 30], staging: [GUARD, ARCHWAY] });
    const state = opened(made).state;
    expect(flagged(state, "table", "engagedThreatLock")).toBe(true);
    const lowered = run(made, state, { verb: "LowerThreat", amount: 3, who: "eachSeat" });
    expect(lowered.seats.map((seat) => seat.threat)).toEqual([50, 27]);
  });

  it("holds only while Guarded Archway is in the staging area", () => {
    const made = table({ threat: [50, 30], staging: [GUARD] });
    const lowered = run(made, opened(made).state, { verb: "LowerThreat", amount: 3, who: "eachSeat" });
    expect(lowered.seats.map((seat) => seat.threat)).toEqual([47, 27]);
  });
});

describe("AttachShadowToAttacker: the shadow card attaches to City Guard and is not discarded after the attack (22045:A:2)", () => {
  const attacking = (made: ReturnType<typeof table>, enemy: string): { state: ScenarioState; shadow: string } => {
    const base = opened(made).state;
    const dealt = dealOneShadow(base, idOf(base, enemy), [], made.ctx);
    const shadow = dealt.cards[idOf(dealt, enemy)]?.shadowId ?? "";
    return { state: { ...dealt, pendingAttack: { enemyId: idOf(dealt, enemy), seat: 0, defenderId: null, undefended: true } } as unknown as ScenarioState, shadow };
  };

  it("attaches to City Guard, faceup, and leaves its shadow cards", () => {
    const made = table({ deck: [VIGIL] });
    const { state, shadow } = attacking(made, GUARD);
    expect(state.cards[shadow]?.code).toBe(VIGIL);
    const done = run(made, state, { verb: "AttachShadowToAttacker", title: "City Guard" }, { sourceId: shadow });
    expect(done.cards[shadow]).toMatchObject({ zone: "attached", host: idOf(done, GUARD), face: "up" });
    expect(done.cards[idOf(done, GUARD)]?.shadowId ?? null).toBeNull();
  });

  it("does nothing for any other attacker: the card stays a shadow card", () => {
    const made = table({ deck: [VIGIL], engaged: [ELITE] });
    const { state, shadow } = attacking(made, ELITE);
    const done = run(made, state, { verb: "AttachShadowToAttacker", title: "City Guard" }, { sourceId: shadow });
    expect(done.cards[shadow]?.zone).toBe("shadow");
  });
});

describe("stage B: City Guard cannot have more damage than the stage says, and stage 4B waits for its hit points (22050:B:1, 22053:B:3)", () => {
  const damaged = (made: ReturnType<typeof table>, state: ScenarioState, amount: number): number => placeDamage(state, idOf(state, GUARD), amount, made.ctx.cards, [], "framework", UNATTRIBUTED).cards[idOf(state, GUARD)]?.damage ?? 0;

  it("takes at most 5, 10, 15 and 20 damage on the four stages", () => {
    const caps = [5, 10, 15, 20];
    STAGES.forEach((stage, index) => {
      const made = table({ stage, threat: [0, 0] });
      expect(damaged(made, opened(made).state, 40)).toBe(caps[index]);
    });
  });

  it("the cap counts the damage it has: 3 on it and 4 more leave it at 5", () => {
    const made = table({ threat: [0, 0] });
    const state = opened(made).state;
    const hurt = updateCard(state, idOf(state, GUARD), { damage: 3 });
    expect(damaged(made, hurt, 4)).toBe(5);
  });

  it("stage 4B with its quest points in progress advances once City Guard has taken its hit points, and not before", () => {
    const made = table({ stage: "22053", progress: 20, threat: [0, 0] });
    const state = opened(made).state;
    const guard = idOf(state, GUARD);
    const advance = (damage: number): boolean => {
      // The window of the combat phase is closed: the table asks to advance between two steps of the round (advanceFreed).
      const hurt = syncConstants({ ...updateCard(state, guard, { damage }), window: null }, made.ctx);
      return advanceFreed(hurt, made.ctx, []).stageCleared === true;
    };
    expect(advance(19)).toBe(false);
    expect(advance(20)).toBe(true);
  });
});

function updateSeat(state: ScenarioState, seat: number, threat: number): ScenarioState {
  const [first, second] = state.seats;
  return { ...state, seats: seat === 0 ? [{ ...first, threat }, second] : [first, { ...second, threat }] } as ScenarioState;
}
