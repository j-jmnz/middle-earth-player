// Rules: alep.loot-piles, alep.looter-x, rr.travel, rr.cost, rr.limits, rr.attachment-cards, rr.forced, rr.damage (data/rules/entries.json); ledger lines of Ambush at Erelas (data/printed/oaths-of-the-rohirrim.json).
import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { hasTrait } from "../../../rules/interpret/conditions.ts";
import { lootPile } from "../../../rules/families/eorl/looter.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { updateCard, type GameEvent, type ScenarioState } from "../../../rules/core/state.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { withoutLine } from "../../../../test/harness/card-spec.ts";
import { finish, idOf, legalIntents, legalTargets, resolveRecords, run as runInstruction, send, start, statOf, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";

// Moments of Ambush at Erelas that a spec row cannot hold: a limit used again, a Travel cost that cannot be paid, the stage that holds the advance, a card of the box with a sphere, a check made at the event. The stand-in heroes have 2 Willpower, 2 Attack,
// 2 Defense and 6 hit points; every seat starts at threat 28.
const ID = "ambush-at-erelas";
const STAGE_1 = "300086";
const STAGE_2 = "300087";
const THIEF = "300052";
const RINGLEADER = "300047";
const pile = (to: string, ...codes: string[]) => codes.map((code) => ({ code, to, loot: true as const }));
const table = (layout: Layout, effects: readonly Effect[], extra: readonly string[] = []) => tableFromLayout(ID, layout, { effects, extra });
const actionOf = (made: ReturnType<typeof table>, state: ScenarioState, effectId: string) => legalIntents(state, made.ctx).find((intent) => intent.type === "Trigger" && intent.effectId === effectId);

// The stage's Action is used while the window offers it: the player decides the optional engagement first.
function atAction(made: ReturnType<typeof table>) {
  let run = start(made.state);
  if (run.state.window?.kind === "optionalEngage") run = send(run, { type: "DeclineEngage" }, made.ctx);
  return run;
}

describe("300086:B:2 Drive Them Away: the Encounter Action used again in the same round is refused", () => {
  lineSpec("300086:B:2", "Encounter Action: 5 progress come off and the chosen pile card is discarded; used again in the same round it is refused", (effects) => {
    const made = table({ stage: STAGE_1, progress: 10, phase: "Encounter", engaged: ["f3"], under: pile("f3", "c1", "c2") }, effects);
    let run = atAction(made);
    const use = actionOf(made, run.state, "300086:action:1");
    expect(use).toBeDefined();
    run = finish(send(run, use as never, made.ctx), made.ctx);
    expect(run.state.cards[idOf(run.state, STAGE_1)]?.progress).toBe(5);
    expect(lootPile(run.state, idOf(run.state, "f3"))).toHaveLength(1);
    expect(actionOf(made, run.state, "300086:action:1")).toBeUndefined();
  });
});

describe("300087:B:2 Ambush!: the Planning Action used again a fifth time in the round is refused, the limit being four", () => {
  lineSpec("300087:B:2", "Planning Action: used four times in a round by the group, a fifth use again in the round is refused", (effects) => {
    const made = table({ stage: STAGE_2, progress: 25, phase: "Planning", engaged: ["f3"], under: pile("f3", "c1", "c1", "c1", "c1", "c1") }, effects);
    let run = start(made.state);
    for (let use = 0; use < 4; use += 1) {
      const trigger = actionOf(made, run.state, "300087:action:1");
      expect(trigger, `use ${use + 1}`).toBeDefined();
      run = finish(send(run, trigger as never, made.ctx), made.ctx);
    }
    expect(run.state.cards[idOf(run.state, STAGE_2)]?.progress).toBe(5);
    expect(lootPile(run.state, idOf(run.state, "f3"))).toHaveLength(1);
    expect(actionOf(made, run.state, "300087:action:1")).toBeUndefined();
  });
});

describe("Drive Them Away (stage 1B holds the advance)", () => {
  // The stage has no quest points: it advances as soon as 1 + 2 per player resource tokens lie on it. An enemy destroyed puts the token that makes the count.
  const destroyed = (made: ReturnType<typeof table>, tokens: number): ScenarioState => {
    const state = updateCard(made.state, idOf(made.state, STAGE_1), { resources: tokens });
    const steps: EngineStep[] = [];
    const event = { trigger: "enemyDestroyed", seat: 0, cardId: idOf(state, "f3") } as GameEvent;
    return finish({ state: settle(fireForced({ ...state, window: null }, event, made.ctx, steps), made.ctx, steps), steps }, made.ctx).state;
  };
  lineSpec("300086:B:3", "the players cannot advance with fewer than 1 + 2 per player tokens, and advance at once with that many", (effects) => {
    const solo = table({ stage: STAGE_1, engaged: ["f3"] }, effects);
    expect(destroyed(solo, 1).cards[idOf(solo.state, STAGE_1)]?.zone).toBe("questStage");
    expect(destroyed(solo, 2).cards[idOf(solo.state, STAGE_2)]?.zone).toBe("questStage");
    const pair = table({ stage: STAGE_1, seats: 2, engaged: ["f3"] }, effects);
    expect(destroyed(pair, 3).cards[idOf(pair.state, STAGE_1)]?.zone).toBe("questStage");
    expect(destroyed(pair, 4).cards[idOf(pair.state, STAGE_2)]?.zone).toBe("questStage");
  });
});

describe("Travel costs that choose an enemy (rr.travel)", () => {
  const canTravel = (made: ReturnType<typeof table>, code: string): boolean => legalTargets(start(made.state).state, { type: "Travel" }, made.ctx).includes(idOf(made.state, code));
  lineSpec("300053:A:1", "Travel: the players cannot travel with no enemy in play to choose, nor when no player can add a card; with both they can", (effects) => {
    expect(canTravel(table({ phase: "Travel", staging: ["300053", "f3"], deckOf: ["c1"] }, effects), "300053")).toBe(true);
    expect(canTravel(table({ phase: "Travel", staging: ["300053"], deckOf: ["c1"] }, effects), "300053")).toBe(false);
    expect(canTravel(table({ phase: "Travel", staging: ["300053", "f3"], deckOf: [] }, effects), "300053")).toBe(false);
  });
  lineSpec("300055:A:1", "Travel: the players cannot travel when no enemy is engaged with a player (an enemy in the staging area is not); with one they can", (effects) => {
    expect(canTravel(table({ phase: "Travel", staging: ["300055"], engaged: ["f3"] }, effects), "300055")).toBe(true);
    expect(canTravel(table({ phase: "Travel", staging: ["300055", "f3"] }, effects), "300055")).toBe(false);
  });
});

describe("Cards that hold a loot pile or an Item", () => {
  lineSpec("300029:A:1", "While attached to a hero it counts as a Condition attachment", (effects) => {
    const made = table({ attached: [{ code: "300029", to: "dh1", encounter: true }] }, effects);
    expect(hasTrait(made.state, idOf(made.state, "300029"), "Condition", made.ctx)).toBe(true);
  });
  // The engine reads a CountsAs record without its condition (the other cards that attach to an enemy, 21060 and 22019, are read the same way): the host is an enemy because the card attaches only to one.
  lineSpec("300057:A:1", "While attached to an enemy it counts as a Condition attachment and gives the enemy +1 Threat and +1 Attack for each attachment in its pile", (effects) => {
    const onEnemy = table({ staging: ["f3"], attached: [{ code: "300057", to: "f3", encounter: true }], under: pile("f3", "attachment") }, effects);
    expect(hasTrait(onEnemy.state, idOf(onEnemy.state, "300057"), "Condition", onEnemy.ctx)).toBe(true);
    expect(statOf(onEnemy.state, onEnemy.ctx.cards, "f3", "threat")).toBe(4);
  });
  lineSpec("300057:A:2", "When Revealed: each player adds an Item attachment they control to that enemy's loot pile, and a non-Item stays", (effects) => {
    // Blade of Gondolin (01039) is an Item; the stand-in attachment has no trait.
    const made = table({ engaged: ["f0"], attached: [{ code: "01039", to: "dh1" }, { code: "attachment", to: "dh1" }] }, effects, ["01039"]);
    const done = resolveRecords(made.state, made.ctx, "300057", "whenRevealed");
    const enemy = idOf(done.state, "f0");
    expect(lootPile(done.state, enemy).map((id) => done.state.cards[id]?.code)).toEqual(["01039"]);
    expect(done.state.cards[idOf(done.state, "300057")]?.host).toBe(enemy);
  });
  lineSpec("300052:A:2", "Forced: damage to Sneaky Thief holding pile cards is cancelled and the pile discarded to its owners; with an empty pile the damage is taken", (effects) => {
    const full = table({ engaged: [THIEF], under: pile(THIEF, "c1", "c2") }, effects);
    const thief = idOf(full.state, THIEF);
    const hit = runInstruction(full, full.state, { verb: "DamageCard", amount: 2, target: "self" }, { sourceId: thief });
    expect(hit.cards[thief]?.damage ?? 0).toBe(0);
    expect(lootPile(hit, thief)).toHaveLength(0);
    expect(hit.seats[0]?.discard).toHaveLength(2);
    const bare = table({ engaged: [THIEF] }, effects);
    const taken = runInstruction(bare, bare.state, { verb: "DamageCard", amount: 1, target: "self" }, { sourceId: idOf(bare.state, THIEF) });
    expect(taken.cards[idOf(taken, THIEF)]?.damage).toBe(1);
  });
  lineSpec("300047:A:1", "Cannot take more than 5 damage each round", (effects) => {
    const made = table({ engaged: [RINGLEADER] }, effects);
    const id = idOf(made.state, RINGLEADER);
    const once = runInstruction(made, made.state, { verb: "DamageCard", amount: 4, target: "self" }, { sourceId: id });
    const twice = runInstruction(made, once, { verb: "DamageCard", amount: 4, target: "self" }, { sourceId: id });
    expect(twice.cards[id]?.damage).toBe(5);
  });
});

describe("300087:B:1 an enemy checks at the event, not when a queued Forced effect resolves", () => {
  // The Ringleader (engagement cost 0) enters the staging area during side A's When Revealed: the stage's Forced effect is not in force then, so it makes no check and stays in the staging area. The same table with
  // the record's `not revealing` condition removed shows the check is the one that keeps it there.
  const without = (effects: readonly Effect[]): readonly Effect[] => effects.map((effect) => (effect.id === "300087:forced:1" ? ({ ...effect, condition: undefined } as Effect) : effect));
  const flip = (effects: readonly Effect[]) => {
    const made = table({ stage: STAGE_2, side: "A", setAside: [RINGLEADER], deck: ["f3"] }, effects);
    const done = resolveRecords(made.state, made.ctx, "300087", "whenRevealed", idOf(made.state, STAGE_2));
    return done.state.cards[idOf(done.state, RINGLEADER)]?.zone;
  };
  it("300087:B:1 the Ringleader stays in the staging area when it is added by the stage's own When Revealed", () => {
    expect(flip(EFFECTS)).toBe("staging");
  });
  it("300087:B:1 the same flip with the check removed engages the Ringleader, so the check is what keeps it in the staging area", () => {
    expect(flip(without(EFFECTS))).toBe("engaged");
  });
  it("300087:B:1 an enemy added to the staging area after the flip, with the record removed, stays there", () => {
    const made = table({ stage: STAGE_2, staging: [THIEF] }, withoutLine(EFFECTS, "300087:B:1"));
    const steps: EngineStep[] = [];
    const event = { trigger: "addedToStaging", seat: 0, cardId: idOf(made.state, THIEF) } as GameEvent;
    const state = settle(fireForced({ ...made.state, window: null }, event, made.ctx, steps), made.ctx, steps);
    expect(state.cards[idOf(state, THIEF)]?.zone).toBe("staging");
  });
});

describe("300058:A:3 Stockpile Barricade", () => {
  it("300058:A:3 an enemy with an attachment in its loot pile makes no immediate attack when Looter resolves", () => {
    const made = table({ staging: ["300058"], engaged: ["f0"], under: pile("f0", "attachment") }, EFFECTS);
    const steps: EngineStep[] = [];
    const event = { trigger: "lootResolved", seat: 0, cardId: idOf(made.state, "f0"), subject: idOf(made.state, "f0") } as GameEvent;
    const state = settle(fireForced({ ...made.state, window: null }, event, made.ctx, steps), made.ctx, steps);
    expect(state.window?.kind).not.toBe("defense");
  });
});
