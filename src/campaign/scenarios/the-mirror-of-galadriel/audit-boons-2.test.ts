// Rules: alep.the-mirror-of-galadriel-mirror-log, alep.the-mirror-of-galadriel-retreat, alep.the-mirror-of-galadriel-defense, rr.engagement-check (data/rules/entries.json); ledger lines 506063:A:1, 506063:A:2, 506064:A:2, 506065:A:1, 506065:A:2, 506065:A:3, 506066:A:1, 506066:A:2, 506067:A:1, 506067:A:2.
// An audit of The Mirror of Galadriel (card-audit), the Set 2 boons: each test is built from the printed words, the rule spans and the scenario's readings (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md), on the smallest table of the scene kit. A line's test runs again without the line's records and must fail there (`lineSpec`).
import { describe, expect } from "vitest";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { attachTargetCodes, idOf, opened, send, legalIntents, statOf } from "../../../../test/harness/scene-kit.ts";
import { pick } from "../../../../test/harness/pick.ts";
import { updateCard } from "../../../rules/core/state.ts";
import { STAGE_1, TOWER, exhaustedCard, offers, runUntil, progressOn, tableOf, triggerAction, zoneOfCode } from "./audit-boons-kit.ts";

// The encounter and combat phases are over (the table has passed on to the refresh phase or later).
const afterCombat = (state: Parameters<typeof zoneOfCode>[0]): boolean => state.phase !== "Encounter" && state.phase !== "Combat";

describe("506063 Tookish Defenders", () => {
  const bonus = (effects: Parameters<typeof tableOf>[0], layout: Parameters<ReturnType<typeof tableOf>>[0], threat?: number): number[] => {
    const made = tableOf(effects)({ seats: 1, phase: "Planning", play: ["506063"], mirror: { log: [[]] }, ...layout, ...(threat != null ? { threat: [threat, threat] as [number, number] } : {}) });
    return [statOf(made.state, made.cards, "506063", "attack"), statOf(made.state, made.cards, "506063", "defense")];
  };
  lineSpec("506063:A:1", "+2 Attack and +2 Defense while you are engaged with an enemy whose engagement cost is higher than your threat", (effects) => {
    expect(bonus(effects, {})).toEqual([1, 1]);
    // f0 costs 50, threat 28: higher.
    expect(bonus(effects, { engaged: ["f0"] })).toEqual([3, 3]);
    // The cost is not higher than a threat of 50 (equal) or 51, and is higher than 49.
    expect(bonus(effects, { engaged: ["f0"] }, 50)).toEqual([1, 1]);
    expect(bonus(effects, { engaged: ["f0"] }, 51)).toEqual([1, 1]);
    expect(bonus(effects, { engaged: ["f0"] }, 49)).toEqual([3, 3]);
  });
  lineSpec("506063:A:1", "an enemy in the staging area or engaged with the other player does not count", (effects) => {
    expect(bonus(effects, { staging: ["f0"] })).toEqual([1, 1]);
    expect(bonus(effects, { seats: 2, engaged: [{ code: "f0", seat: 1 }], mirror: { log: [[], []] } })).toEqual([1, 1]);
    expect(bonus(effects, { seats: 2, engaged: [{ code: "f0", seat: 0 }], mirror: { log: [[], []] } })).toEqual([3, 3]);
  });
  const questing = (effects: Parameters<typeof tableOf>[0], layout: Parameters<ReturnType<typeof tableOf>>[0]) => {
    const made = tableOf(effects)({ seats: 1, phase: "Quest", stage: STAGE_1, play: [{ code: "506063" }], mirror: { log: [[]] }, ...layout });
    const run = send(opened(made), { type: "Commit", cardIds: [idOf(made.state, "506063")] }, made.ctx);
    return { made, run, offered: legalIntents(run.state, made.ctx).some((intent) => intent.type === "Trigger" && intent.effectId === "506063:response:1") };
  };
  lineSpec("506063:A:2", "after you exhaust it (it commits to the quest), 1 progress is removed from your active location", (effects) => {
    const { made, run, offered } = questing(effects, { active: { code: TOWER, progress: 3 } });
    expect(offered).toBe(true);
    const done = runUntil(made, run, { use: ["506063:response:1"], stop: (state) => state.window?.kind === "pass" });
    expect(exhaustedCard(done.state, "506063")).toBe(true);
    expect(progressOn(done.state, TOWER)).toBe(2);
  });
  lineSpec("506063:A:2", "with no progress on the active location, or no active location, the Response is not offered", (effects) => {
    expect(questing(effects, { active: { code: TOWER, progress: 0 } }).offered).toBe(false);
    expect(questing(effects, {}).offered).toBe(false);
    expect(questing(effects, { active: { code: TOWER, progress: 1 } }).offered).toBe(true);
  });
  lineSpec("506063:A:2", "it removes progress from the active location of its controller: with two players, the other player's location keeps its progress", (effects) => {
    const { made, run } = questing(effects, { seats: 2, active: { code: TOWER, progress: 3 }, mirror: { log: [[], []], second: "505051" } });
    const state = { ...run.state, cards: { ...run.state.cards, [run.state.secondActiveLocation ?? ""]: { ...run.state.cards[run.state.secondActiveLocation ?? ""]!, progress: 3 } } };
    const done = runUntil(made, { state, steps: run.steps }, { use: ["506063:response:1"], stop: (st) => st.window?.kind === "pass" });
    expect(progressOn(done.state, TOWER)).toBe(2);
    expect(progressOn(done.state, "505051")).toBe(3);
  });
});
describe("506064 Fireworks", () => {
  lineSpec("506064:A:1", "attaches to a hero only", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Planning", hand: ["506064"], play: ["01016"] });
    expect(attachTargetCodes(made, "506064").sort()).toEqual(["dh1", "dh2"]);
  });
  // The enemies are engaged at the start of the combat phase and each is dealt a shadow card (Old Guesthouse, whose shadow retreats 2); the Action is used as soon as a shadow card lies on an enemy.
  const fireworks = (effects: Parameters<typeof tableOf>[0], layout: Parameters<ReturnType<typeof tableOf>>[0], answer: string) => {
    const made = tableOf(effects)({ phase: "Encounter", attached: [{ code: "506064", to: "dh1" }], deck: ["505047", "505047", "f0", "f0"], mirror: { log: [[]] }, ...layout });
    const seen: string[] = [];
    const run = runUntil(made, send(opened(made), { type: "DeclineEngage" }, made.ctx), { use: ["506064:action:1"], stop: (state) => state.window?.kind === "defense", pick: (state) => (state.window?.kind === "choose" ? (seen.push(...state.window.options), pick(answer)(state)) : "") });
    return { made, state: run.state, used: run.used, seen };
  };
  const shadows = (state: Parameters<typeof zoneOfCode>[0], code: string): number => Object.values(state.cards).filter((card) => card.code === code && card.shadowId != null).length;
  lineSpec("506064:A:2", "all shadow cards dealt to all enemies engaged with the chosen player are discarded; the card goes to the victory display", (effects) => {
    const { state, used } = fireworks(effects, { seats: 1, engaged: [{ code: "f0", seat: 0 }, { code: "f3", seat: 0 }] }, "seat:0");
    expect(used).toEqual(["506064:action:1"]);
    expect(shadows(state, "f0")).toBe(0);
    expect(shadows(state, "f3")).toBe(0);
    expect(Object.values(state.cards).filter((card) => card.code === "505047" && card.zone === "encounterDiscard").length).toBe(2);
    expect(zoneOfCode(state, "506064")).toBe("victory");
    // No enemy is engaged, so no shadow card is dealt: the Action is never offered.
    expect(fireworks(effects, { seats: 1, staging: ["f0"] }, "seat:0").used).toEqual([]);
  });
  lineSpec("506064:A:2", "the player chosen decides whose shadow cards go: the other player's enemy keeps its shadow card", (effects) => {
    const layout = { seats: 2 as const, engaged: [{ code: "f0", seat: 0 }, { code: "f3", seat: 1 }], mirror: { log: [[], []] } };
    const first = fireworks(effects, layout, "seat:0");
    expect(first.seen.length).toBeGreaterThan(0);
    expect([shadows(first.state, "f0"), shadows(first.state, "f3")]).toEqual([0, 1]);
    const second = fireworks(effects, layout, "seat:1");
    expect([shadows(second.state, "f0"), shadows(second.state, "f3")]).toEqual([1, 0]);
  });
});
describe("506065 Supplies from Bree", () => {
  lineSpec("506065:A:1", "attaches to your play area, not to a character", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Planning", hand: ["506065"], play: ["01016"] });
    expect(attachTargetCodes(made, "506065")).toEqual([""]);
  });
  lineSpec("506065:A:2", "when it enters play, 5 resource tokens are placed on it", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Planning", hand: ["506065"], mirror: { log: [[]] } });
    const run = runUntil(made, send(opened(made), { type: "PlayCard", cardId: idOf(made.state, "506065"), payments: [], hostId: "seat:0" }, made.ctx), { use: ["506065:response:1"], stop: (state) => state.cards[idOf(state, "506065")]?.zone === "play" && state.window?.kind === "pass" });
    expect(run.used).toEqual(["506065:response:1"]);
    expect(run.state.cards[idOf(run.state, "506065")]?.resources).toBe(5);
  });
  const hurt = (made: ReturnType<ReturnType<typeof tableOf>>, damage: Record<string, number>) => {
    let state = made.state;
    for (const [code, amount] of Object.entries(damage)) state = updateCard(state, idOf(state, code), { damage: amount });
    return state;
  };
  lineSpec("506065:A:3", "remove 1 resource token to heal 1 damage from a character (of any player)", (effects) => {
    const made = tableOf(effects)({ seats: 2, phase: "Planning", play: [{ code: "506065", resources: 3 }], mirror: { log: [[], []] } });
    const state = hurt(made, { dh3: 2 });
    const done = triggerAction(made, state, "506065", "506065:action:1", pick("dh3"), 1);
    expect(done.cards[idOf(done, "dh3")]?.damage).toBe(1);
    expect(done.cards[idOf(done, "506065")]?.resources).toBe(2);
    expect(zoneOfCode(done, "506065")).toBe("play");
  });
  lineSpec("506065:A:3", "with no resource token left it is added to the victory display", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Planning", play: [{ code: "506065", resources: 1 }], mirror: { log: [[]] } });
    const done = triggerAction(made, hurt(made, { dh1: 3 }), "506065", "506065:action:1", pick("dh1"), 1);
    expect(done.cards[idOf(done, "dh1")]?.damage).toBe(2);
    expect(zoneOfCode(done, "506065")).toBe("victory");
  });
  lineSpec("506065:A:3", "the Action is not offered when no character has damage", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Planning", play: [{ code: "506065", resources: 2 }], mirror: { log: [[]] } });
    expect(offers(made, made.state, "506065:action:1")).toBe(false);
    expect(offers(made, hurt(made, { dh1: 1 }), "506065:action:1")).toBe(true);
  });
});
describe("506066 Paladin Took II", () => {
  lineSpec("506066:A:1", "each enemy in play, in the staging area or engaged, gets +5 engagement cost", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Planning", play: ["506066"], staging: ["f0"], engaged: ["f3"], mirror: { log: [[]] } });
    expect(statOf(made.state, made.cards, "f0", "engagementCost")).toBe(55);
    expect(statOf(made.state, made.cards, "f3", "engagementCost")).toBe(55);
  });
  // The first player engages the enemy by choice in the encounter phase; the Response is used when offered, and the combat phase is played with the hero taking any attack undefended.
  const engage = (effects: Parameters<typeof tableOf>[0], enemy: string, threat = 28, seat?: number, early = false) => {
    const made = tableOf(effects)({ seats: seat === 1 ? 2 : 1, phase: "Encounter", play: ["506066"], staging: [enemy], threat: [threat, threat], mirror: { log: seat === 1 ? [[], []] : [[]] } });
    const target = seat === 1 ? (made.seat1Hero ?? "") : made.hero;
    const run = runUntil(made, opened(made), { engage: idOf(made.state, enemy), engageSeat: seat ?? 0, use: ["506066:response:1"], undefended: target, stop: (state) => (early && state.cards[idOf(state, "506066")]?.exhausted === true) || afterCombat(state) });
    return { made, ...run, hurt: run.state.cards[target]?.damage ?? 0 };
  };
  lineSpec("506066:A:2", "engaging a non-unique enemy whose cost is higher than your threat: Paladin exhausts and the enemy cannot attack you this round", (effects) => {
    const done = engage(effects, "f0");
    expect(done.used).toEqual(["506066:response:1"]);
    expect(done.hurt).toBe(0);
    expect(exhaustedCard(engage(effects, "f0", 28, undefined, true).state, "506066")).toBe(true);
    // A threat of 54 is below the cost of 55; the Response is offered.
    expect(engage(effects, "f0", 54).used).toEqual(["506066:response:1"]);
    // Not stopped, with no Response: a unique enemy, an enemy at or below your threat (the cost is 55 with the +5), and an enemy another player engages.
    const unique = engage(effects, "143023");
    expect([unique.used, unique.hurt > 0]).toEqual([[], true]);
    // The cost is 55 with the +5: a threat of 55 is not lower.
    const equal = engage(effects, "f0", 55);
    expect([equal.used, equal.hurt > 0]).toEqual([[], true]);
    const other = engage(effects, "f0", 28, 1);
    expect([other.used, other.hurt > 0]).toEqual([[], true]);
  });
});
describe("506067 Organized Defense", () => {
  lineSpec("506067:A:1", "attaches to a hero only, one copy for the player", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Planning", hand: ["506067"], play: ["01016"] });
    expect(attachTargetCodes(made, "506067").sort()).toEqual(["dh1", "dh2"]);
    const twice = tableOf(effects)({ seats: 1, phase: "Planning", hand: ["506067"], attached: [{ code: "506067", to: "dh1" }] });
    expect(attachTargetCodes(twice, "506067")).toEqual([]);
  });
  // A shadow card (Old Guesthouse: Retreat 2) lands on the undefended hero; with no active location the 2 progress go on the main quest, whose stage 2B holds 3 before.
  const retreat = (effects: Parameters<typeof tableOf>[0], boons: number, layout: Parameters<ReturnType<typeof tableOf>>[0] = {}) => {
    const made = tableOf(effects)({ seats: 1, phase: "Encounter", stage: STAGE_1, progress: 3, engaged: ["f0"], deck: ["505047", "f0", "f0"], attached: [{ code: "506067", to: "dh1" }], mirror: { log: [Array.from({ length: boons }, () => "505011")] }, ...layout });
    const run = runUntil(made, send(opened(made), { type: "DeclineEngage" }, made.ctx), { use: ["506067:response:1"], undefended: made.hero, stop: afterCombat });
    return { used: run.used, progress: progressOn(run.state, STAGE_1), state: run.state };
  };
  lineSpec("506067:A:2", "cancel X progress just placed on the main quest, X the boons you earned; the card goes to the victory display", (effects) => {
    const one = retreat(effects, 1);
    expect(one.used).toEqual(["506067:response:1"]);
    expect(one.progress).toBe(4);
    expect(zoneOfCode(one.state, "506067")).toBe("victory");
    const two = retreat(effects, 2);
    expect(two.progress).toBe(3);
  });
  lineSpec("506067:A:2", "it cancels no more than was just placed: with 5 boons, the 3 progress already there stay", (effects) => {
    expect(retreat(effects, 5).progress).toBe(3);
    // Progress that an active location takes is not progress on the main quest: no Response.
    const done = retreat(effects, 5, { active: TOWER });
    expect(done.used).toEqual([]);
    expect(done.progress).toBe(3);
    expect(progressOn(done.state, TOWER)).toBe(2);
    expect(zoneOfCode(done.state, "506067")).not.toBe("victory");
  });
});
