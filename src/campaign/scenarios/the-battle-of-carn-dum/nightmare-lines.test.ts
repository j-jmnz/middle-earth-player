// Rules: mec108.thaurdir, mec108.side-quests-in-play, rr.shadow-effects, rr.step-6-4a, rr.forced, rr.response, rr.first-player, rr.explored, rr.lasting-effects, rr.cannot, rr.immune, faq.lasting-effects, faq.additional-attacks (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { defeatSideQuest } from "../../../rules/families/sidequests/quest.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { expireModifiers, flagged, type ScenarioState } from "../../../rules/core/state.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { shadowCards, spawn } from "../../../rules/core/zones.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import { fightEnemy, finish, first, idOf, legalIntents, send, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";

// The lines of the Battle of Carn Dûm Nightmare deck that a card-spec row cannot show (nightmare.test.ts holds the rest): shadow cards dealt to an enemy by earlier effects, a lasting effect that outlives the attack and a Response that exists only
// while a shadow card can be discarded. Each test title starts with the line id it covers.
const ID = "the-battle-of-carn-dum";
const WIGHT = "904402";
const ELITE = "904403";
const GATES = "904405";
const RALLY = "904410";
const STAGE1 = "10125";
const at = (layout: Layout = {}) => tableFromLayout(ID, layout);
const zoneOf = (state: ScenarioState, code: string) => state.cards[first(state, code)]?.zone;
const dealt = (state: ScenarioState, enemy: string, times: number): ScenarioState => {
  let next = state;
  for (let one = 0; one < times; one += 1) next = spawn(next, "f0", { zone: "shadow", enemyId: idOf(state, enemy) }, "down").state;
  return next;
};

describe("904402 Orc Wight", () => {
  it("904402:A:2 returns the attacker to the staging area once the attack ends when another shadow card is dealt to it", () => {
    const fought = fightEnemy(at, WIGHT, "f3", {}, { undefended: true, tweak: (state) => dealt(state, "f3", 1) });
    expect(zoneOf(fought.run.state, "f3")).toBe("staging");
  });

  it("904402:A:2 leaves the attacker engaged when this is its only shadow card", () => {
    const fought = fightEnemy(at, WIGHT, "f3", {}, { undefended: true });
    expect(zoneOf(fought.run.state, "f3")).toBe("engaged");
  });
});

describe("904403 Thaurdir's Elite", () => {
  const third = (shadows: number) => {
    const made = at({ engaged: [ELITE], play: ["ally"] });
    const state = dealt(made.state, ELITE, shadows);
    const elite = idOf(state, ELITE);
    const last = shadowCards(state.cards[elite]).at(-1);
    return settle(fireForced({ ...state, window: null }, { trigger: "shadowDealtTo", seat: null, cardId: elite, subject: elite, ...(last ? { other: last } : {}) }, made.ctx, []), made.ctx, []);
  };

  it("904403:A:1 discards all the shadow cards dealt to it when it holds 3, and each player discards an ally he controls", () => {
    const state = third(3);
    expect(shadowCards(state.cards[idOf(state, ELITE)])).toHaveLength(0);
    expect(zoneOf(state, "ally")).toBe("discard");
  });

  it("904403:A:1 does nothing with 2 shadow cards dealt to it", () => {
    const state = third(2);
    expect(shadowCards(state.cards[idOf(state, ELITE)])).toHaveLength(2);
    expect(zoneOf(state, "ally")).toBe("play");
  });
});

describe("904405 Gates of Carn Dûm", () => {
  it("904405:A:1 stays in the discard pile when no enemy is in the staging area", () => {
    const made = at({ discard: [GATES] });
    const state = settle(fireForced({ ...made.state, window: null }, { trigger: "locationExplored", seat: 0, cardId: idOf(made.state, GATES), subject: idOf(made.state, GATES) }, made.ctx, []), made.ctx, []);
    expect(zoneOf(state, GATES)).toBe("encounterDiscard");
  });

  it("904405:A:1 is dealt to the enemy with the lowest engagement cost in the staging area, an engaged enemy left out", () => {
    const made = at({ discard: [GATES], staging: ["f0"], engaged: [{ code: "f3", seat: 0 }] });
    const state = settle(fireForced({ ...made.state, window: null }, { trigger: "locationExplored", seat: 0, cardId: idOf(made.state, GATES), subject: idOf(made.state, GATES) }, made.ctx, []), made.ctx, []);
    expect(shadowCards(state.cards[idOf(state, "f0")])).toContain(idOf(state, GATES));
    expect(shadowCards(state.cards[idOf(state, "f3")])).toHaveLength(0);
  });

  it("904405:A:2 holds the attacker's +1 Attack and its immunity to damage until the end of the round, after the attack, not only for it", () => {
    const fought = fightEnemy(at, GATES, "f3", {}, { undefended: true });
    const state = fought.run.state;
    const enemy = state.cards[idOf(state, "f3")]!;
    expect(modifiedStat(state, enemy, "attack", fought.ctx.cards)).toBe(2);
    expect(flagged(state, enemy.id, "cannotTakeDamage")).toBe(true);
    const later = expireModifiers(state, ["endOfRound"]);
    expect(modifiedStat(later, later.cards[enemy.id]!, "attack", fought.ctx.cards)).toBe(1);
    expect(flagged(later, enemy.id, "cannotTakeDamage")).toBe(false);
  });
});

describe("904410 Rally the Fighters", () => {
  // The side quest is defeated as the engine defeats one: its own event then opens the Response window.
  const defeated = (state: ScenarioState, made: ReturnType<typeof at>) => settle(defeatSideQuest({ ...state, window: null }, idOf(state, RALLY), made.ctx, []), made.ctx, []);

  it("904410:A:3 is offered as a Response while an enemy in play holds a shadow card, and discards 1 shadow card from each enemy in play", () => {
    const made = at({ stage: STAGE1, staging: [RALLY, "f0"], engaged: [{ code: "f3", seat: 0 }] });
    const state = defeated(dealt(dealt(made.state, "f0", 2), "f3", 1), made);
    const trigger = legalIntents(state, made.ctx).find((intent) => intent.type === "Trigger");
    expect(trigger).toBeDefined();
    const done = finish(send({ state, steps: [] }, trigger as PlayerIntent, made.ctx), made.ctx).state;
    expect(shadowCards(done.cards[idOf(done, "f0")])).toHaveLength(1);
    expect(shadowCards(done.cards[idOf(done, "f3")])).toHaveLength(0);
  });

  it("904410:A:3 is not offered while no enemy in play holds a shadow card", () => {
    const made = at({ stage: STAGE1, staging: [RALLY, "f0", "f3"] });
    const state = defeated(made.state, made);
    expect(legalIntents(state, made.ctx).some((intent) => intent.type === "Trigger")).toBe(false);
  });
});
