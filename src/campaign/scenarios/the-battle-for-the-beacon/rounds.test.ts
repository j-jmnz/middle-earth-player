// Rules: rr.damage, rr.cancel, rr.forced, rr.step-6-4-2, mec108.time-x, hrd.current-quest (data/rules/entries.json); ledger lines of The Battle for the Beacon (data/printed/oaths-of-the-rohirrim.json).
// The moments of The Battle for the Beacon over rounds and seats (lines.test.ts holds the beacon, the mark and the stair): Time 3 and stage 3B, the Host's Action, the second seat, the advances, and what the cards leave alone.
import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { flagged, type ScenarioState } from "../../../rules/core/state.ts";
import { settle } from "../../../rules/engine/machine.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { announce, attack, endPhase, endRound, resolve, travel } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { codesIn, drive, fight, finish, idOf, legalIntents, opened, resolveRecords, run, send, statOf, tableFromLayout, type Layout, type Run } from "../../../../test/harness/scene-kit.ts";
import { atQuestChoice, BEACON, damageOf, faceOf, HOST, ID, progressOf, QUEST, STAGE_1, STAGE_2, STAGE_3, table, trigger } from "./kit.ts";

describe("300089:B:2 and 300090:B:4 Hold the Hilltop and The Last Push over the rounds, to the end of each round", () => {
  const DECK = ["place", "place", "place", "place", "place", "place", "place", "place", "f0", "f0", "f0", "f0"];
  const upTo = (made: ReturnType<typeof table>, from: Run, round: number): Run => fight(made, from, (s) => s.round >= round || s.lost === true);
  const counters = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.resources ?? 0;

  lineSpec("300089:B:2", "Time 3: the counter comes off at the end of the refresh phase, then the end-of-round damage; the stage advances at the end of the third round, with 1 damage each round", (effects) => {
    const made = table({ stage: STAGE_2, timeCounters: 3, phase: "Combat", setAside: [HOST], staging: [BEACON, { code: QUEST, upgraded: true }], deck: DECK }, effects);
    let current = upTo(made, opened(made), 1);
    expect([damageOf(current.state), counters(current.state, STAGE_2), current.state.questStage ? current.state.cards[current.state.questStage]?.code : null], "end of round 1").toEqual([1, 2, STAGE_2]);
    current = upTo(made, current, 2);
    expect([damageOf(current.state), counters(current.state, STAGE_2)], "end of round 2").toEqual([2, 1]);
    current = upTo(made, current, 3);
    expect(current.state.cards[current.state.questStage ?? ""]?.code, "the stage advanced at the end of round 3").toBe(STAGE_3);
    expect(damageOf(current.state), "3 damage in 3 rounds").toBe(3);
  });

  lineSpec("300090:B:4", "stage 3B is not heard at the end of the round that reveals it: the Dunlendings control the beacon then and the players do not lose until the end of the next round", (effects) => {
    const made = table({ stage: STAGE_2, timeCounters: 1, phase: "Combat", setAside: [HOST], staging: [BEACON, { code: QUEST, upgraded: true }], deck: DECK }, effects);
    let current = upTo(made, opened(made), 1);
    expect(current.state.cards[current.state.questStage ?? ""]?.code, "3B is the stage").toBe(STAGE_3);
    expect(faceOf(current.state), "3A flipped the side quest to Reclaim the Beacon").toBe("A");
    expect(current.state.lost, "not lost at the end of the round that revealed 3B").toBeFalsy();
    current = upTo(made, current, 2);
    expect(current.state.lost, "lost at the end of the next round").toBe(true);
  });

  lineSpec("300089:B:4", "if a Response flips Defend the Beacon to Reclaim the Beacon the Dunlendings control the beacon and the players lose at once", (effects) => {
    const made = table({ stage: STAGE_2, timeCounters: 3, phase: "Encounter", staging: [{ code: BEACON, damage: 1 }, { code: QUEST, upgraded: true, progress: 2 }] }, effects);
    const hit = run(made, opened(made).state, { verb: "DamageBeacon", amount: 2 });
    const intent = trigger(hit, made.ctx, "300070:response:1");
    expect(intent, "the Response is offered").toBeDefined();
    const flipped = finish(send(send({ state: hit, steps: [] }, intent as PlayerIntent, made.ctx), { type: "Choose", optionId: "2" }, made.ctx), made.ctx).state;
    expect(faceOf(flipped)).toBe("A");
    expect(flipped.lost).toBe(true);
    // On stage 1B the same flip is no loss.
    const first = table({ stage: STAGE_1, phase: "Encounter", staging: [{ code: BEACON, damage: 1 }, { code: QUEST, upgraded: true, progress: 2 }] }, effects);
    const hitFirst = run(first, opened(first).state, { verb: "DamageBeacon", amount: 2 });
    const response = trigger(hitFirst, first.ctx, "300070:response:1") as PlayerIntent;
    const done = finish(send(send({ state: hitFirst, steps: [] }, response, first.ctx), { type: "Choose", optionId: "2" }, first.ctx), first.ctx).state;
    expect(faceOf(done)).toBe("A");
    expect(done.lost).toBeFalsy();
  });
});

describe("300088 Battle for the Hill", () => {
  lineSpec("300088:A:1", "Setup: the encounter deck is shuffled", (effects) => {
    const made = table({ stage: STAGE_1, side: "A", phase: "Planning", deck: ["place", "place", "place", "place", "place", "place", "place", "place", "f0", "f0", "f0", "f0"] }, effects);
    const before = [...made.state.encounterDeck];
    const done = resolveRecords(made.state, made.ctx, STAGE_1, "setup");
    expect(done.state.encounterDeck, "the same cards").toHaveLength(before.length);
    expect(done.state.encounterDeck, "in another order").not.toEqual(before);
  });

  // The quest phase: the first player keeps the main quest, both heroes commit (4 Willpower, no Threat in the staging area), and every window is passed.
  const quest = (effects: readonly Effect[], side: "reclaim" | "defend", progress: number): Run => {
    const made = table({ stage: STAGE_1, progress, phase: "Planning", staging: [BEACON, side === "defend" ? { code: QUEST, upgraded: true } : QUEST], deck: ["f0", "f0", "f0", "f0", "f0", "f0"] }, effects);
    let current = atQuestChoice(made);
    current = finish(send(current, { type: "Choose", optionId: "main" }, made.ctx), made.ctx);
    current = send(send(current, { type: "Commit", cardIds: [idOf(current.state, "dh1"), idOf(current.state, "dh2")] }, made.ctx), { type: "Pass" }, made.ctx);
    for (let guard = 0; guard < 20 && current.state.phase === "Quest" && !current.state.lost; guard += 1) {
      if (current.state.window?.kind === "choose") current = finish(current, made.ctx);
      else {
        const pass = legalIntents(current.state, made.ctx).find((intent) => intent.type === "Pass");
        if (!pass) break;
        current = send(current, pass as PlayerIntent, made.ctx);
      }
    }
    return current;
  };
  const stageCode = (state: ScenarioState): string | undefined => state.cards[state.questStage ?? ""]?.code;

  lineSpec("300088:B:2", "the stage cannot be defeated while the Dunlendings control the beacon: its progress stays above 12 and it advances when the players control the beacon", (effects) => {
    const held = quest(effects, "reclaim", 10);
    expect(stageCode(held.state), "Reclaim the Beacon shows").toBe(STAGE_1);
    expect(held.state.cards[held.state.questStage ?? ""]?.progress, "the progress stays").toBeGreaterThanOrEqual(12);
    expect(stageCode(quest(effects, "defend", 10).state), "Defend the Beacon shows").toBe(STAGE_2);
  });
});

describe("300060:A:2 Host of Rohan: the Action used again in the same phase is refused", () => {
  lineSpec("300060:A:2", "Action: the group pays 2 from any pools (1 from each of two heroes) and readies the Host; used again in the same phase it is refused", (effects) => {
    const made = table({ phase: "Planning", play: [HOST], exhaustedCards: [HOST], heroResources: 1 }, effects);
    const start = opened(made);
    const use = trigger(start.state, made.ctx, "300060:action:1");
    expect(use, "the Action is offered with 2 resources between the heroes").toBeDefined();
    let current = finish(send(start, use as PlayerIntent, made.ctx), made.ctx);
    expect(current.state.cards[idOf(current.state, HOST)]?.exhausted, "readied").toBe(false);
    // Exhausted again and paid for again: the limit refuses it.
    const refilled: ScenarioState = { ...current.state, cards: { ...current.state.cards, ...Object.fromEntries(["dh1", "dh2"].map((code) => [idOf(current.state, code), { ...current.state.cards[idOf(current.state, code)]!, resources: 3 }])), [idOf(current.state, HOST)]: { ...current.state.cards[idOf(current.state, HOST)]!, exhausted: true } } };
    current = opened(made, refilled);
    expect(trigger(current.state, made.ctx, "300060:action:1"), "the second use in the phase").toBeUndefined();
  });

});

describe("300040:A:1 and 300039:A:1 against the last and the first player", () => {
  lineSpec("300040:A:1", "Forced: the last player's hero takes the attack from the staging area, not the first player's", (effects) => {
    const made = table({ seats: 2, phase: "Combat", staging: ["300040"] }, effects);
    const done = fight(made, opened(made), (s) => s.round >= 1 || s.lost === true);
    expect([damageOf(done.state, "dh3"), damageOf(done.state, "dh1")]).toEqual([3, 0]);
  });

  lineSpec("300039:A:1", "Forced: the immediate attack on entering the staging area is against the first player, whoever that is", (effects) => {
    const made = table({ seats: 2, firstPlayer: 1, phase: "Combat", staging: ["300039"] }, effects);
    const entered = resolveRecords(made.state, made.ctx, "300039", "forced", idOf(made.state, "300039"));
    expect(entered.state.window?.kind === "defense" ? entered.state.window.seat : null, "the first player defends").toBe(1);
  });
});

describe("300089:A:1 and 300090:A:1 on the advance", () => {
  const STAGE_2_ADVANCE = (effects: readonly Effect[], layout: Layout, to: string) => {
    const made = table({ phase: "Combat", setAside: [HOST], staging: [BEACON, { code: QUEST, upgraded: true }], deck: ["f3", "place", "place", "place", "place"], ...layout }, effects);
    return { made, done: fight(made, opened(made), (s) => s.round >= 1 && s.cards[s.questStage ?? ""]?.code === to) };
  };

  lineSpec("300089:A:1", "When Revealed on the advance from stage 1: Defend the Beacon is topped up to X progress and the first player adds the first enemy discarded to the staging area", (effects) => {
    const { done } = STAGE_2_ADVANCE(effects, { stage: STAGE_1, progress: 12, phase: "Quest" }, STAGE_2);
    expect(progressOf(done.state), "progress topped up to X = 3").toBe(3);
    expect(codesIn(done.state, "staging")).toContain("f3");
  });

  lineSpec("300090:A:1", "When Revealed on the advance from stage 2: Defend the Beacon loses its progress and flips, Host of Rohan enters play and the first player adds an enemy", (effects) => {
    const { done } = STAGE_2_ADVANCE(effects, { stage: STAGE_2, timeCounters: 1, staging: [BEACON, { code: QUEST, upgraded: true, progress: 3 }] }, STAGE_3);
    expect([progressOf(done.state), faceOf(done.state)]).toEqual([0, "A"]);
    expect([flagged(done.state, "table", "dunlendingsControlBeacon"), flagged(done.state, "table", "playersControlBeacon")], "the Dunlendings control the beacon again").toEqual([true, false]);
    expect(done.state.cards[idOf(done.state, HOST)]?.zone).toBe("play");
    expect(codesIn(done.state, "staging")).toContain("f3");
  });
});

// Rows that say what a card does not do. They pass without the records, so they are plain tests (a card-spec row must fail without them); the positive rows of spec.test.ts are the tests that fail without the records.
describe("what the Battle for the Beacon cards leave alone", () => {
  const SPEC = (layout: Layout, acts: Parameters<typeof playedLayout>[2]) => playedLayout(ID, layout, acts, EFFECTS).run.state;
  const RECLAIM = [BEACON, QUEST];
  const DEFEND = [BEACON, { code: QUEST, upgraded: true as const }];

  it("300033:A:1 a card of another title in play stays when the discarded card has no copy", () => {
    const state = SPEC({ engaged: ["300033"], hand: ["event", "event"], play: ["ally"] }, announce("engaged", "300033"));
    expect(state.cards[idOf(state, "ally")]?.zone).toBe("play");
  });
  it("300036:A:2 an exhausted ally is not chosen and nothing is exhausted", () => {
    const state = SPEC({ engaged: ["300036"], play: ["ally"], exhaustedCards: ["ally"] }, announce("engaged", "300036"));
    expect(state.cards[idOf(state, "dh1")]?.exhausted).toBe(false);
  });
  it("300036:A:3 a character with 2 Attack is not exhausted", () => {
    const state = SPEC({ engaged: ["f3"] }, attack("f3", { shadow: "300036", undefended: true }));
    expect([state.cards[idOf(state, "dh1")]?.exhausted, state.cards[idOf(state, "dh2")]?.exhausted]).toEqual([false, false]);
  });
  it("300038:A:2 an enemy that is not a Dunland one discards no resource", () => {
    const state = SPEC({ staging: ["300038"], engaged: ["f3"], heroResources: 2 }, announce("engaged", "f3"));
    expect([state.cards[idOf(state, "dh1")]?.resources, state.cards[idOf(state, "dh2")]?.resources]).toEqual([2, 2]);
  });
  it("300062:A:1 and 300062:A:2 Bald Hill with the Dunlendings in control keeps its Threat and deals no damage when travelled to", () => {
    const state = SPEC({ phase: "Travel", staging: ["300062", ...RECLAIM] }, travel("300062"));
    expect([damageOf(state), statOf(state, tableFromLayout(ID, {}).ctx.cards, "300062", "threat")]).toEqual([0, 2]);
  });
  it("300063:A:1 Wooden Barricade as the active location deals no damage and takes no progress at the end of the combat phase", () => {
    const state = SPEC({ phase: "Combat", active: "300063", staging: RECLAIM }, endRound);
    expect([damageOf(state), progressOf(state, "300063")]).toEqual([0, 0]);
  });
  it("300065:A:2 a copy of Surrounding Grassland in the staging area keeps the one that left play in the discard pile", () => {
    const state = SPEC({ discard: ["300065"], staging: ["300065"] }, announce("leftPlay", "300065", { explored: true }));
    expect([codesIn(state, "staging").filter((code) => code === "300065").length, state.encounterDiscard.length]).toEqual([1, 1]);
  });
  it("300068:A:2 with the Dunlendings in control nothing is chosen or revealed", () => {
    const state = SPEC({ staging: RECLAIM, deck: ["f0"] }, resolve("300068", "whenRevealed"));
    expect([damageOf(state), state.encounterDeck.length]).toEqual([0, 1]);
  });
  it("300070:A:1 with the players in control an enemy in the staging area can take damage and be engaged by choice", () => {
    const made = table({ staging: [...DEFEND, "f0"] }, EFFECTS);
    expect([flagged(made.state, idOf(made.state, "f0"), "cannotTakeDamage"), flagged(made.state, idOf(made.state, "f0"), "cannotBeOptionallyEngaged")]).toEqual([false, false]);
  });
  it("300061:A:2 an undefended attack deals its damage to the hero, not to the beacon", () => {
    const state = SPEC({ staging: RECLAIM, engaged: ["300035"] }, attack("300035", { shadow: "300061", undefended: true }));
    expect([damageOf(state), damageOf(state, "dh1")]).toEqual([0, 4]);
  });
  it("300059:A:2 the players do not lose one point short of the hit points: 4 of 5 for one player, 7 of 8 for two", () => {
    const one = SPEC({ phase: "Combat", staging: [{ code: BEACON, damage: 3 }, "f3"] }, endPhase);
    expect([damageOf(one), one.lost]).toEqual([4, false]);
    const two = SPEC({ seats: 2, phase: "Combat", staging: [{ code: BEACON, damage: 5 }, "f3", "f0"] }, endPhase);
    expect([damageOf(two), two.lost]).toEqual([7, false]);
  });
  it("300089:B:4 with the players in control the game goes on at the end of the phase", () => {
    expect(SPEC({ stage: STAGE_2, staging: DEFEND, phase: "Combat" }, endPhase).lost).toBeFalsy();
  });
  it("300089:B:3 a side quest other than Defend the Beacon chosen as the current quest reveals no encounter card", () => {
    const made = table({ phase: "Planning", stage: STAGE_2, timeCounters: 3, staging: [...DEFEND, "300038"], deck: ["f0", "f0"] }, EFFECTS);
    const choice = atQuestChoice(made);
    const strife = idOf(choice.state, "300038");
    const chosen = finish(send(choice, { type: "Choose", optionId: strife }, made.ctx), made.ctx);
    expect(chosen.state.encounterDeck.length, "the deck is as it was").toBe(2);
  });
});

describe("the second seat: whose cards, whose enemies and who chooses", () => {
  // The seats the choices of a When Revealed were put to, in order (each is answered with its first option).
  const askedOf = (made: ReturnType<typeof table>, code: string, every = false): number[] => {
    const seats: number[] = [];
    resolveRecords(made.state, made.ctx, code, "whenRevealed", undefined, (state) => {
      if (state.window?.kind !== "choose") return "";
      // Only the either/or questions (a pick of a character is the same player's second step).
      if (every || state.window.options.includes("beacon") || state.window.options.includes("reveal") || state.window.options.includes("return")) seats.push(state.window.seat);
      return state.window.options[0] ?? "";
    });
    return seats;
  };
  const second = (layout: Layout, effects: readonly Effect[]) => table({ seats: 2, ...layout }, effects);
  const engagedBy = (made: ReturnType<typeof table>, code: string, seat: number) => {
    const event = { trigger: "engaged", seat, cardId: idOf(made.state, code), subject: idOf(made.state, code) } as never;
    const steps: Parameters<typeof settle>[2] = [];
    return finish({ state: settle(fireForced({ ...made.state, window: null }, event, made.ctx, steps), made.ctx, steps), steps }, made.ctx, (state) => state.window?.kind === "choose" ? (state.window.options[0] ?? "") : "").state;
  };

  lineSpec("300035:A:1", "Forced: the hero and the non-unique enemy are those of the player the Berserker engages (the second seat), not of the other seat", (effects) => {
    const made = second({ engaged: [{ code: "300035", seat: 1 }, "f3"] }, effects);
    const done = engagedBy(made, "300035", 1);
    expect([damageOf(done, "dh3"), damageOf(done, "dh1"), damageOf(done, "dh2")], "heroes").toEqual([1, 0, 0]);
    expect([damageOf(done, "f3"), damageOf(done, "300035")], "enemies engaged with him: his own Berserker, not the other seat's").toEqual([0, 1]);
  });

  lineSpec("300036:A:2", "Forced: the ally exhausted is the engaged player's, the second seat's, not the first seat's", (effects) => {
    const made = second({ engaged: [{ code: "300036", seat: 1 }], play: [{ code: "ally", seat: 0 }, { code: "ally", seat: 1 }] }, effects);
    const done = engagedBy(made, "300036", 1);
    const allies = Object.values(done.cards).filter((card) => card.code === "ally");
    expect(allies.map((card) => [card.controller, card.exhausted])).toEqual([[0, false], [1, true]]);
  });

  lineSpec("300038:A:2", "Forced: the resource is discarded from a hero of the player the Dunland enemy engages", (effects) => {
    const made = second({ staging: ["300038"], engaged: [{ code: "300034", seat: 1 }], heroResources: 2 }, effects);
    const done = engagedBy(made, "300034", 1);
    expect([done.cards[idOf(done, "dh3")]?.resources, done.cards[idOf(done, "dh1")]?.resources, done.cards[idOf(done, "dh2")]?.resources]).toEqual([1, 2, 2]);
  });

  lineSpec("300068:A:2", "When Revealed: the first player makes the choice, the second seat when he holds the token", (effects) => {
    const made = second({ firstPlayer: 1, staging: [BEACON, { code: QUEST, upgraded: true }], deck: ["f0"] }, effects);
    expect(askedOf(made, "300068")).toEqual([1]);
  });

  lineSpec("300069:A:1", "When Revealed: the first player chooses the enemy, the second seat when he holds the token", (effects) => {
    const made = second({ firstPlayer: 1, engaged: ["f3", { code: "300035", seat: 1 }], staging: [BEACON, QUEST] }, effects);
    expect(askedOf(made, "300069", true), "the question of the enemy").toEqual([1]);
  });

  lineSpec("300067:A:1", "When Revealed: each player chooses for himself, the first player then the other", (effects) => {
    const made = second({ staging: [BEACON, QUEST], play: [{ code: "ally", seat: 0 }, { code: "ally", seat: 0 }, { code: "ally", seat: 1 }, { code: "ally", seat: 1 }, { code: "ally", seat: 1 }] }, effects);
    expect(askedOf(made, "300067"), "the first player, then the other").toEqual([0, 1]);
  });
});

describe("300061:A:1 and 300088:B:1 on the real moments", () => {
  lineSpec("300061:A:1", "Forced: an Enraged Dunlending the engagement check engages deals 1 damage to the beacon", (effects) => {
    const made = table({ phase: "Encounter", threat: [40, 28], staging: ["300061", BEACON, { code: QUEST, upgraded: true }] }, effects);
    const done = drive(made, opened(made), (s) => s.phase === "Combat" && s.cards[idOf(s, "300061")]?.zone === "engaged");
    expect(done.state.cards[idOf(done.state, "300061")]?.zone).toBe("engaged");
    expect(damageOf(done.state)).toBe(1);
  });

  lineSpec("300088:B:1", "Forced: each placement of progress on the stage in the quest phase asks each player, and with every character exhausted by the quest the damage is dealt to the beacon", (effects) => {
    const made = table({ stage: STAGE_1, phase: "Planning", staging: [BEACON, { code: QUEST, upgraded: true }], deck: ["f0", "f0", "f0"] }, effects);
    let current = atQuestChoice(made);
    current = finish(send(current, { type: "Choose", optionId: "main" }, made.ctx), made.ctx);
    current = send(send(current, { type: "Commit", cardIds: [idOf(current.state, "dh1"), idOf(current.state, "dh2")] }, made.ctx), { type: "Pass" }, made.ctx);
    for (let guard = 0; guard < 20 && current.state.phase === "Quest"; guard += 1) {
      if (current.state.window?.kind === "choose") current = finish(current, made.ctx);
      else {
        const pass = legalIntents(current.state, made.ctx).find((intent) => intent.type === "Pass");
        if (!pass) break;
        current = send(current, pass as PlayerIntent, made.ctx);
      }
    }
    expect(current.state.cards[idOf(current.state, STAGE_1)]?.progress, "the heroes placed progress").toBeGreaterThan(0);
    expect(damageOf(current.state)).toBe(1);
  });
});

describe("300034:A:2 Wild Ravager: the attacker cannot take damage until the end of the round", () => {
  lineSpec("300034:A:2", "Shadow: the attacking enemy takes no damage, and the effect lasts until the end of the round", (effects) => {
    const done = playedLayout(ID, { engaged: ["f3"] }, attack("f3", { shadow: "300034", undefended: true }), effects, true);
    const id = idOf(done.run.state, "f3");
    expect(done.run.state.modifiers.filter((modifier) => modifier.instanceId === id && modifier.stat === "cannotTakeDamage").map((modifier) => modifier.until)).toEqual(["endOfRound"]);
    const hit = run({ ctx: done.table.ctx }, done.run.state, { verb: "DamageCard", amount: 2, target: "self" }, { sourceId: id });
    expect(hit.cards[id]?.damage ?? 0, "no damage taken").toBe(0);
  });
});
