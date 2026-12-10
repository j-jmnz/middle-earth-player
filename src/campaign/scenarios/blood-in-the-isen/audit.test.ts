// Rules: rr.defense-strength, rr.engaged, rr.forced, rr.shadow-effects, rr.damage, rr.travel, rr.modifiers, rr.doomed-x (data/rules/entries.json); ledger lines 306193:A:2, 306195:A:3, 306196:A:1, 306197:A:2, 306198:A:1, 306199:A:1, 306199:A:2, 306200:A:3, 306201:A:1, 306201:A:2, 306202:A:1, 306204:A:1, 306205:A:1 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, Locations and treacheries)
import { describe, expect, it } from "vitest";

import { endPhase, endRound, reveal, travel } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { fightEnemy, finish, idOf, opened, resolveRecords, send, statOf, type Layout } from "../../../../test/harness/scene-kit.ts";
import { answering, damageOf, tokensOn, isenTable, ISEN } from "../../../../test/scenarios/blood-in-the-isen/moments.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";

// An audit of Blood in the Isen written from the printed lines: each test plays the moment the card prints (a real attack, a real engagement, a real travel or reveal) on the records, and again without the records of its line, where it must fail.
const threatOf = (state: ScenarioState, seat = 0): number => state.seats[seat]?.threat ?? -1;
const tokensOf = (state: ScenarioState): number => tokensOn(state, "306193");
const STAGE_1A: Layout = { stage: "306207", side: "A" };

describe("Rohan Renegade", () => {
  // The Renegade (Attack 3) attacks the first seat's hero dh1 (Defense 2) or an ally defender (Defense 1), with a plain card for its shadow.
  const damageTo = (effects: readonly Effect[], defender: string, play: Layout["play"]): number => {
    const done = fightEnemy((layout: Layout) => isenTable(layout, effects), "f0", "306196", { ...STAGE_1A, play }, { defender: (table) => idOf(table.state, defender) });
    return damageOf(done.run.state, defender);
  };
  lineSpec("306196:A:1", "a hero defending against it adds no Defense (3 damage, not 1), and an ally defending does add its Defense (3 less 1 is 2)", (effects) => {
    expect(damageTo(effects, "dh1", [])).toBe(3);
    expect(damageTo(effects, "ally", ["ally"])).toBe(2);
  });
});

describe("the Dunlending engagement Forced effects", () => {
  // The first player engages the enemy by choice in the encounter phase (an Engage intent the engine offers), and the questions that follow are answered with the first option.
  const engaged = (effects: readonly Effect[], enemy: string, layout: Layout) => {
    const made = isenTable({ ...STAGE_1A, phase: "Encounter", staging: [enemy], threat: [40, 40], ...layout }, effects);
    const id = idOf(made.state, enemy);
    return finish(send(opened(made), { type: "Engage", enemyId: id }, made.ctx), made.ctx).state;
  };

  lineSpec("306198:A:1", "Fleet-footed Dunlending engaging a player discards an attachment that player controls, and does nothing to a player with none", (effects) => {
    const hit = engaged(effects, "306198", { attached: [{ code: "attachment", to: "dh1" }] });
    expect(hit.cards[idOf(hit, "attachment")]?.zone).toBe("discard");
    const bare = engaged(effects, "306198", {});
    expect(Object.values(bare.cards).filter((card) => card.zone === "discard")).toHaveLength(0);
  });

  lineSpec("306199:A:2", "Spurned Hillman engaging a player raises that player's threat by 1, and no one else's", (effects) => {
    const done = engaged(effects, "306199", { seats: 2, threat: [40, 41] });
    expect([threatOf(done, 0), threatOf(done, 1)]).toEqual([41, 41]);
  });

  // Doomed is a keyword the engine reads from the printed card, so no record of the line exists to remove.
  it("306199:A:1 Doomed 1: revealing Spurned Hillman raises each player's threat by 1", () => {
    const done = playedLayout(ISEN, { ...STAGE_1A, seats: 2, deck: ["306199", "f0"] }, reveal("306199")).run.state;
    expect([threatOf(done, 0), threatOf(done, 1)]).toEqual([29, 29]);
  });
});

describe("Axe-hand's and Contested Battleground's shadows", () => {
  // The attacker: f3 (Attack 1) for Axe-hand's +3, and "mild" (Attack 3) for the threat of Battleground; dh1 defends, or nobody does.
  const fought = (effects: readonly Effect[], shadow: string, enemy: string, options: { undefended?: boolean; pick?: (state: ScenarioState) => string; hand?: Layout["hand"] } = {}) =>
    fightEnemy((layout: Layout) => isenTable(layout, effects), shadow, enemy, { ...STAGE_1A, ...(options.hand ? { hand: options.hand } : {}) }, { ...(options.undefended ? { undefended: true } : {}), ...(options.pick ? { pick: options.pick } : {}) });

  lineSpec("306197:A:2", "the attacking enemy gets +3 Attack, and discarding X cards from the hand cuts that by X: 1 and 3 is 4 against Defense 2 (2 damage), 2 cards discarded make it 2 (none)", (effects) => {
    const plain = fought(effects, "306197", "f3", { pick: answering("keep").pick });
    expect(damageOf(plain.run.state, "dh1")).toBe(2);
    const paid = fought(effects, "306197", "f3", { pick: answering("discard 2").pick });
    expect(damageOf(paid.run.state, "dh1")).toBe(0);
    expect(paid.run.state.seats[0]?.hand).toHaveLength(0);
    // One card discarded cuts one: 3 less 1 is 2, so Attack 3 against Defense 2 is 1 damage.
    expect(damageOf(fought(effects, "306197", "f3", { pick: answering("discard 1").pick }).run.state, "dh1")).toBe(1);
  });

  lineSpec("306200:A:3", "after the attack the defending player raises their threat by the damage it dealt: 4 undefended damage is 4 threat, 2 defended damage is 2, and an attack that deals none raises nothing", (effects) => {
    // The Dunland Chieftain (300033, Attack 4): undefended 4 damage, 4 threat; defended by dh1 (Defense 2) 2 damage, 2 threat; f3 (Attack 1) is stopped by Defense 2.
    expect(threatOf(fought(effects, "306200", "300033", { undefended: true }).run.state)).toBe(32);
    expect(threatOf(fought(effects, "306200", "300033").run.state)).toBe(30);
    expect(threatOf(fought(effects, "306200", "f3").run.state)).toBe(28);
  });
});

describe("Defensive Outcrop", () => {
  const stat = (effects: readonly Effect[], layout: Layout, code: string, which: "attack" | "defense"): number => {
    const made = isenTable({ ...STAGE_1A, ...layout }, effects);
    return statOf(made.state, made.ctx.cards, code, which);
  };
  lineSpec("306201:A:1", "Dunland enemies get +1 Defense from an Outcrop in play and no more from a second copy, and other enemies get none", (effects) => {
    // The Dunland Chieftain (300033) has Defense 4; f3 has Defense 1.
    expect(stat(effects, { staging: ["300033"] }, "300033", "defense")).toBe(4);
    expect(stat(effects, { staging: ["300033", "306201"] }, "300033", "defense")).toBe(5);
    expect(stat(effects, { staging: ["300033", "306201", "306201"] }, "300033", "defense")).toBe(5);
    expect(stat(effects, { staging: ["f3", "306201"] }, "f3", "defense")).toBe(1);
  });

  lineSpec("306201:A:2", "while it is the active location Dunland enemies get +1 Attack, and not when it only lies in the staging area or for another enemy", (effects) => {
    expect(stat(effects, { staging: ["300033", "306201"] }, "300033", "attack")).toBe(4);
    expect(stat(effects, { staging: ["300033"], active: "306201" }, "300033", "attack")).toBe(5);
    expect(stat(effects, { staging: ["f3"], active: "306201" }, "f3", "attack")).toBe(1);
  });
});

describe("North-South Road and West Bank", () => {
  lineSpec("306202:A:1", "travelling to North-South Road has each player deal 1 damage to a character they control: one for each of two players", (effects) => {
    const done = playedLayout(ISEN, { ...STAGE_1A, seats: 2, phase: "Travel", staging: ["306202"] }, travel("306202"), effects).run.state;
    const hurt = (...codes: string[]): number => codes.reduce((sum, code) => sum + damageOf(done, code), 0);
    expect([hurt("dh1", "dh2"), hurt("dh3")]).toEqual([1, 1]);
  });

  lineSpec("306195:A:3", "at the end of the round West Bank raises each player's threat by 1, and not before", (effects) => {
    const layout: Layout = { ...STAGE_1A, seats: 2, phase: "Combat", staging: ["306195"] };
    const before = playedLayout(ISEN, layout, [], effects).run.state;
    expect([threatOf(before, 0), threatOf(before, 1)]).toEqual([28, 28]);
    const after = playedLayout(ISEN, layout, endRound, effects).run.state;
    // 1 from West Bank and 1 from the next round's resource phase (the round the run ends in).
    expect([threatOf(after, 0), threatOf(after, 1)]).toEqual([30, 30]);
  });
});

describe("the Fords check and the treacheries with more than one player", () => {
  lineSpec("306193:A:2", "after the 3 tokens are placed each player raises threat by the printed cost they control above 3: 5 for the first player is 2, and 0 for the second is none", (effects) => {
    const layout: Layout = { ...STAGE_1A, seats: 2, phase: "Planning", staging: ["306193"], play: [{ code: "ally", seat: 0 }, { code: "ally", seat: 0 }, { code: "ally", seat: 0 }, { code: "ally", seat: 0 }, { code: "ally", seat: 0 }] };
    const done = playedLayout(ISEN, layout, endPhase, effects).run.state;
    expect(tokensOf(done)).toBe(3);
    expect([threatOf(done, 0), threatOf(done, 1)]).toEqual([30, 28]);
  });

  // Faramir (06081) is a Noble hero; the stand-in heroes dh1 to dh3 have no trait. `heroResources` gives each stand-in 1 resource.
  const FARAMIR = "06081";
  const rebellion = (effects: readonly Effect[], layout: Layout): ScenarioState => {
    const table = isenTable({ ...STAGE_1A, seats: 2, threat: [40, 40], ...layout }, effects, [FARAMIR]);
    return resolveRecords(table.state, table.ctx, "306205", "whenRevealed").state;
  };
  lineSpec("306205:A:1", "Open Rebellion hurts only the first player's heroes that hold a resource (not a hero with none, not another player's), and raises threat by 1 for each Noble hero hurt", (effects) => {
    // Seat 0 is the first player: dh1 and dh2 hold a resource and are hurt; Faramir (Noble) holds none and is not; dh3 belongs to seat 1.
    const first = rebellion(effects, { heroResources: 1, heroes: [{ code: FARAMIR, seat: 0, resources: 0 }] });
    expect([damageOf(first, "dh1"), damageOf(first, "dh2"), damageOf(first, "dh3"), damageOf(first, FARAMIR)]).toEqual([1, 1, 0, 0]);
    expect([threatOf(first, 0), threatOf(first, 1)], "no Noble hero was hurt").toEqual([40, 40]);
    // Seat 1 is the first player: only dh3 and Faramir (with a resource) are hurt, and the one Noble hero hurt raises seat 1's threat by 1.
    const second = rebellion(effects, { firstPlayer: 1, heroResources: 1, heroes: [{ code: FARAMIR, seat: 1, resources: 1 }] });
    expect([damageOf(second, "dh1"), damageOf(second, "dh2"), damageOf(second, "dh3"), damageOf(second, FARAMIR)]).toEqual([0, 0, 1, 1]);
    expect([threatOf(second, 0), threatOf(second, 1)]).toEqual([40, 41]);
  });

  lineSpec("306204:A:1", "Heavy Losses: a player with a damaged character raises threat by 1 for each and takes no damage; a player with none deals 1 damage to 3 different characters", (effects) => {
    // Seat 0 has dh1 and dh2; seat 1 has dh3 and two allies.
    const layout: Layout = { ...STAGE_1A, seats: 2, deck: ["306204", "f0"], play: [{ code: "ally", seat: 1 }, { code: "ally", seat: 1 }] };
    const allies = (state: ScenarioState) => Object.values(state.cards).filter((card) => card.code === "ally");
    // Nobody is damaged: seat 0 cannot reach 3 characters and damages both heroes; seat 1 damages 3 of dh3 and its two allies, which is all of them.
    const clean = playedLayout(ISEN, layout, reveal("306204"), effects, true).run.state;
    expect([damageOf(clean, "dh1"), damageOf(clean, "dh2"), damageOf(clean, "dh3")]).toEqual([1, 1, 1]);
    expect(allies(clean).map((card) => card.damage ?? 0)).toEqual([1, 1]);
    expect([threatOf(clean, 0), threatOf(clean, 1)]).toEqual([28, 28]);
    // An ally of seat 1 is damaged: seat 1 raises threat by 1 and takes no damage, while seat 0 still damages its heroes.
    const hurt = playedLayout(ISEN, { ...layout, play: [{ code: "ally", seat: 1, damage: 1 }, { code: "ally", seat: 1 }] }, reveal("306204"), effects, true).run.state;
    expect([damageOf(hurt, "dh1"), damageOf(hurt, "dh2"), damageOf(hurt, "dh3")]).toEqual([1, 1, 0]);
    expect(allies(hurt).map((card) => card.damage ?? 0).sort()).toEqual([0, 1]);
    expect([threatOf(hurt, 0), threatOf(hurt, 1)]).toEqual([28, 29]);
  });
});
