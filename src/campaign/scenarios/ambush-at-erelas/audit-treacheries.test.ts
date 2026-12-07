// Rules: alep.loot-piles, alep.errata.lootpiles, alep.looter-x, rr.forced, rr.travel, rr.cost, rr.step-6-4-2, rr.quest-advancement (data/rules/entries.json); ledger lines 300027:A:1, 300027:A:2, 300028:A:1, 300028:A:2, 300029:A:1, 300029:A:2, 300030:A:1, 300031:A:1, 300032:A:2, 300056:A:1, 300056:A:2, 300057:A:1, 300057:A:2.
// An audit of Ambush at Erelas (card-audit), the encounter treacheries: each test is built from the printed words, the alep.* spans and the scenario's readings (docs/scenarios/oaths-of-the-rohirrim/ambush-at-erelas.md), on the smallest table of the scene kit. A line's test runs again without the line's records and must fail there (`lineSpec`). The shared tables and helpers are in audit-kit.ts.
import { describe, expect, it } from "vitest";
import { EFFECTS } from "../../../effects/index.ts";
import { updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import { hostCode, codesIn, drive, engagedCodes, fightEnemy, finish, idOf, idsOf, opened, send, statOf, zoneOf } from "../../../../test/harness/scene-kit.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { COLD, WINDS, HUNGRY, EXPOSED, FARMHOUSE, MILL, CHAOS, LOOTED, SWORDSMAN, ALLY, SCOUT, BLADE, AXE, VIGILANT, CAUSE, FAVOR, Made, tableOf, inPlay, exhausted, damageOn, pileOf, hostedBy, revealWith, recording, controllers } from "./audit-kit.ts";

describe("300027:A:1 Cold from the Mountains, When Revealed", () => {
  lineSpec("300027:A:1", "a player with more than 2 allies discards 1; with more than 5, 2 instead; with 2 or fewer, none", (effects) => {
    const allies = (count: number): string[] => Array.from({ length: count }, () => ALLY);
    expect(inPlay(revealWith(tableOf(effects)({ seats: 1, play: allies(2), deck: ["f0"] }), COLD), ALLY, 0)).toBe(2);
    expect(inPlay(revealWith(tableOf(effects)({ seats: 1, play: allies(3), deck: ["f0"] }), COLD), ALLY, 0)).toBe(2);
    expect(inPlay(revealWith(tableOf(effects)({ seats: 1, play: allies(5), deck: ["f0"] }), COLD), ALLY, 0)).toBe(4);
    expect(inPlay(revealWith(tableOf(effects)({ seats: 1, play: allies(6), deck: ["f0"] }), COLD), ALLY, 0)).toBe(4);
  });
  lineSpec("300027:A:1", "each player counts their own allies: the player with 3 loses 1, the player with 2 loses none, the player with 6 loses 2", (effects) => {
    const play = [ALLY, ALLY, ALLY, { code: ALLY, seat: 1 }, { code: ALLY, seat: 1 }];
    const done = revealWith(tableOf(effects)({ seats: 2, play, deck: ["f0"] }), COLD);
    expect([inPlay(done, ALLY, 0), inPlay(done, ALLY, 1)]).toEqual([2, 2]);
    const six = [{ code: ALLY, seat: 1 }, ...Array.from({ length: 5 }, () => ({ code: ALLY, seat: 1 })), ALLY];
    const other = revealWith(tableOf(effects)({ seats: 2, play: six, deck: ["f0"] }), COLD);
    expect([inPlay(other, ALLY, 0), inPlay(other, ALLY, 1)]).toEqual([1, 4]);
  });
  lineSpec("300027:A:2", "Shadow: the defending player exhausts a character they control, one of their own and not of another player; the attack goes on", (effects) => {
    const seen: string[] = [];
    const fought = fightEnemy(tableOf(effects), COLD, "f0", { seats: 2, play: [ALLY, { code: ALLY, seat: 1 }] }, { undefended: true, pick: recording(seen, [], ALLY) });
    expect(seen.length).toBeGreaterThan(0);
    expect(controllers(fought.run.state, seen)).toEqual([0]);
    const exhaustedAllies = Object.values(fought.run.state.cards).filter((card) => card.code === ALLY && card.exhausted === true);
    expect(exhaustedAllies.map((card) => card.controller)).toEqual([0]);
    expect(damageOn(fought.run.state, "dh1")).toBe(1);
  });
});
describe("300028 Exhausting Winds", () => {
  lineSpec("300028:A:1", "each character of any player with more than 1 remaining hit point takes 1 damage; each other character is exhausted, not damaged", (effects) => {
    // dh1 has 1 hit point left and dh2 has 6: dh2 and the fresh ally (2 hit points) take 1 and are not exhausted; the ally with 1 left and dh1 are exhausted and take none.
    const made = tableOf(effects)({ seats: 2, play: [{ code: ALLY, seat: 0 }, { code: ALLY, seat: 1, damage: 1 }], deck: ["f0"] });
    const hurt = updateCard(made.state, made.hero, { damage: 5 });
    const done = revealWith({ ...made, state: hurt }, WINDS);
    expect([exhausted(done, "dh1"), damageOn(done, "dh1")]).toEqual([true, 5]);
    expect([exhausted(done, "dh2"), damageOn(done, "dh2")]).toEqual([false, 1]);
    expect([exhausted(done, "dh3"), damageOn(done, "dh3")]).toEqual([false, 1]);
    const [fresh, worn] = idsOf(done, ALLY).map((id) => done.cards[id]);
    expect([fresh?.exhausted === true, fresh?.damage]).toEqual([false, 1]);
    expect([worn?.exhausted === true, worn?.damage]).toEqual([true, 1]);
  });
  lineSpec("300028:A:2", "Shadow: after the attack the defending character takes damage equal to its remaining hit points less 1", (effects) => {
    const defended = fightEnemy(tableOf(effects), WINDS, "f0", { seats: 1 });
    // f0 attacks 1 against defense 2 and deals none: the hero has 6 hit points and is left with 1.
    expect(damageOn(defended.run.state, "dh1")).toBe(5);
    const hurt = fightEnemy(tableOf(effects), WINDS, "f0", { seats: 1 }, { tweak: (state, made) => updateCard(state, made.hero, { damage: 3 }) });
    expect(damageOn(hurt.run.state, "dh1")).toBe(5);
    // An undefended attack has no defending character, so the shadow deals nothing; a hero the attack destroys takes nothing more.
    const undefended = fightEnemy(tableOf(effects), WINDS, "f0", { seats: 1 }, { undefended: true });
    expect(damageOn(undefended.run.state, "dh1")).toBe(1);
    const destroyed = fightEnemy(tableOf(effects), WINDS, "f0", { seats: 1 }, { undefended: true, tweak: (state, made) => updateCard(state, made.hero, { damage: 5 }) });
    expect(zoneOf(destroyed.run.state, "dh1")).toBe("discard");
  });
});
describe("300029 Tired and Hungry", () => {
  const HEROES_OUT = ["dh1", "dh2"];
  lineSpec("300029:A:2", "When Revealed: attaches to a ready hero of any player that the first player chooses, with no copy of itself; an exhausted hero is not offered", (effects) => {
    const seen: string[] = [];
    const made = tableOf(effects)({ seats: 2, firstPlayer: 1, exhaustedCards: ["dh1"], deck: ["f0"] });
    const askedBy: number[] = [];
    const done = revealWith(made, HUNGRY, recording(seen, askedBy, "dh3"));
    expect(askedBy).toEqual([1]);
    expect(hostCode(done, HUNGRY)).toBe("dh3");
    expect(seen.map((id) => done.cards[id]?.code).sort()).toEqual(["dh2", "dh3"]);
    expect(zoneOf(done, "f0")).toBe("encounterDeck");
  });
  lineSpec("300029:A:2", "When Revealed: a hero that carries a copy is not offered; the card attaches to another hero", (effects) => {
    const made = tableOf(effects)({ seats: 1, attached: [{ code: HUNGRY, to: "dh1", encounter: true }], deck: ["f0"] });
    const done = revealWith(made, HUNGRY);
    expect(hostedBy(done, HUNGRY, "dh1")).toBe(1);
    expect(hostedBy(done, HUNGRY, "dh2")).toBe(1);
  });
  it("300029:A:2 When Revealed: a card that attached to a hero does not gain surge, even when no other hero is free for a copy", () => {
    const made = tableOf(EFFECTS)({ seats: 1, attached: [{ code: HUNGRY, to: "dh1", encounter: true }], deck: ["f0"] });
    const done = revealWith(made, HUNGRY);
    expect(hostedBy(done, HUNGRY, "dh2")).toBe(1);
    expect(zoneOf(done, "f0")).toBe("encounterDeck");
  });
  lineSpec("300029:A:2", "When Revealed: with no ready hero without a copy it gains surge, so one more encounter card is revealed", (effects) => {
    const noneReady = revealWith(tableOf(effects)({ seats: 1, exhaustedCards: HEROES_OUT, deck: ["f0"] }), HUNGRY);
    expect(zoneOf(noneReady, "f0")).toBe("staging");
    const allCarry = revealWith(tableOf(effects)({ seats: 1, attached: [{ code: HUNGRY, to: "dh1", encounter: true }, { code: HUNGRY, to: "dh2", encounter: true }], deck: ["f0"] }), HUNGRY);
    expect(zoneOf(allCarry, "f0")).toBe("staging");
  });
  lineSpec("300029:A:1", "Forced: after a location is explored the attached hero is exhausted; a location that is not explored leaves it ready", (effects) => {
    // The active place has 2 quest points: the hero dh2 (willpower 2) explores it; the ally (willpower 1) does not.
    const explore = (committer: string): ScenarioState => {
      const made = tableOf(effects)({ seats: 1, phase: "Quest", active: "place", play: [ALLY], attached: [{ code: HUNGRY, to: "dh1", encounter: true }] });
      const committed = send(opened(made), { type: "Commit", cardIds: [idOf(made.state, committer)] }, made.ctx);
      return drive(made, committed, (state) => state.phase !== "Quest").state;
    };
    const explored = explore("dh2");
    expect(zoneOf(explored, "place")).not.toBe("activeLocation");
    expect(exhausted(explored, "dh1")).toBe(true);
    const short = explore(ALLY);
    expect(zoneOf(short, "place")).toBe("activeLocation");
    expect(exhausted(short, "dh1")).toBe(false);
  });
});
describe("300030 Exposed to the Elements", () => {
  const stagingStep = (made: Made): ScenarioState => {
    const committed = send(opened(made), { type: "Commit", cardIds: [made.hero2] }, made.ctx);
    return finish(drive(made, committed, (state) => state.phase !== "Quest"), made.ctx).state;
  };
  lineSpec("300030:A:1", "Forced: at the end of the staging step, cards are discarded until a treachery is discarded, and that treachery is revealed", (effects) => {
    // The first card, f0, is the staging step's own reveal; the two f3 are discarded, then Cold from the Mountains is discarded and revealed: one of three allies goes.
    const made = tableOf(effects)({ seats: 1, phase: "Quest", staging: [EXPOSED], play: [ALLY, ALLY, ALLY], deck: ["f0", "f3", "f3", COLD, "f0"] });
    const done = stagingStep(made);
    expect(inPlay(done, ALLY, 0)).toBe(2);
    expect(done.encounterDiscard.map((id) => done.cards[id]?.code)).toEqual(expect.arrayContaining(["f3", "f3", COLD]));
    expect(zoneOf(done, "f0")).toBe("staging");
  });
  lineSpec("300030:A:1", "Forced: a deck that runs out has the discard pile shuffled into it and the discarding goes on", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Quest", staging: [EXPOSED], play: [ALLY, ALLY, ALLY], deck: ["f0", "f3"], discard: [COLD] });
    const done = stagingStep(made);
    expect(inPlay(done, ALLY, 0)).toBe(2);
  });
  lineSpec("300030:A:1", "Forced: with no treachery in the deck or the discard pile nothing is revealed and the quest goes on", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Quest", staging: [EXPOSED], play: [ALLY, ALLY, ALLY], deck: ["f0", "f3", "f3"] });
    const done = stagingStep(made);
    expect(inPlay(done, ALLY, 0)).toBe(3);
    expect(done.encounterDiscard.map((id) => done.cards[id]?.code)).toEqual(["f3", "f3"]);
  });
});
describe("300031 Old Farmhouse and 300032 Abandoned Mill", () => {
  // The active location has the progress it needs but 2; dh1 (willpower 2) explores it.
  const explored = (made: Made): ScenarioState => {
    const committed = send(opened(made), { type: "Commit", cardIds: [made.hero] }, made.ctx);
    return finish(drive(made, committed, (state) => state.phase !== "Quest"), made.ctx).state;
  };
  lineSpec("300031:A:1", "Forced: after Old Farmhouse is explored, cards are discarded until a location is discarded and it is added to the staging area, not revealed", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Quest", active: { code: FARMHOUSE, progress: 2 }, deck: ["treachery", "f3", "place", "f0"] });
    const done = explored(made);
    expect(zoneOf(done, FARMHOUSE)).not.toBe("activeLocation");
    expect(zoneOf(done, "place")).toBe("staging");
    expect(zoneOf(done, "f3")).toBe("encounterDiscard");
    expect(zoneOf(done, "f0")).toBe("encounterDeck");
    const short = explored(tableOf(effects)({ seats: 1, phase: "Quest", active: { code: FARMHOUSE, progress: 1 }, deck: ["treachery", "f3", "place", "f0"] }));
    expect(zoneOf(short, FARMHOUSE)).toBe("activeLocation");
    expect(zoneOf(short, "place")).toBe("encounterDeck");
  });
  lineSpec("300032:A:2", "Forced: after Abandoned Mill is explored, cards are discarded until an enemy is discarded and it is added to the staging area, not engaged", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Quest", active: MILL, deck: ["treachery", "place", "f3", "f0"] });
    const done = explored(made);
    expect(zoneOf(done, MILL)).not.toBe("activeLocation");
    expect(zoneOf(done, "f3")).toBe("staging");
    expect(zoneOf(done, "place")).toBe("encounterDiscard");
    expect(zoneOf(done, "f0")).toBe("encounterDeck");
    const none = explored(tableOf(effects)({ seats: 1, phase: "Quest", active: MILL, deck: ["treachery", "place"] }));
    expect(zoneOf(none, MILL)).not.toBe("activeLocation");
    expect(codesIn(none, "staging")).toEqual([]);
  });
});
describe("300056 Chaos in the Hills", () => {
  lineSpec("300056:A:1", "When Revealed: the engaged enemy with the highest engagement cost, of any player, returns to the staging area; the others stay", (effects) => {
    const done = revealWith(tableOf(effects)({ seats: 2, engaged: [{ code: "f0", seat: 1 }, { code: SWORDSMAN, seat: 0 }], deck: ["f3"] }), CHAOS);
    expect(zoneOf(done, "f0")).toBe("staging");
    expect(zoneOf(done, SWORDSMAN)).toBe("engaged");
    expect(zoneOf(done, "f3")).toBe("encounterDeck");
  });
  lineSpec("300056:A:1", "When Revealed: an enemy in the staging area is not returned; with no engaged enemy the card gains surge", (effects) => {
    const done = revealWith(tableOf(effects)({ seats: 1, staging: ["f0"], deck: ["f3"] }), CHAOS);
    expect(zoneOf(done, "f0")).toBe("staging");
    expect(zoneOf(done, "f3")).toBe("staging");
  });
  it("300056:A:1 When Revealed: with an enemy returned the card does not gain surge, even when it was the only engaged enemy", () => {
    const done = revealWith(tableOf(EFFECTS)({ seats: 1, engaged: ["f0"], deck: ["f3"] }), CHAOS);
    expect(zoneOf(done, "f0")).toBe("staging");
    expect(zoneOf(done, "f3")).toBe("encounterDeck");
  });
});
describe("300056:A:2 Chaos in the Hills, Shadow", () => {
  lineSpec("300056:A:2", "Shadow: after the attack the attacking enemy engages the next player, whose Looter resolves, and makes an immediate attack against that player", (effects) => {
    const fought = fightEnemy(tableOf(effects), CHAOS, SWORDSMAN, { seats: 2, deckOf: [{ code: BLADE, seat: 0 }, { code: CAUSE, seat: 1 }] }, { undefended: true });
    expect(engagedCodes(fought.run.state, 1)).toEqual([SWORDSMAN]);
    expect(engagedCodes(fought.run.state, 0)).toEqual([]);
    expect(damageOn(fought.run.state, "dh1")).toBe(2);
    expect(damageOn(fought.run.state, "dh3")).toBe(2);
    expect(pileOf(fought.run.state, SWORDSMAN)).toContain(CAUSE);
  });
  lineSpec("300056:A:2", "Shadow: with one player there is no next player, so the enemy stays engaged and makes no further attack", (effects) => {
    const fought = fightEnemy(tableOf(effects), CHAOS, SWORDSMAN, { seats: 1 }, { undefended: true });
    expect(engagedCodes(fought.run.state, 0)).toEqual([SWORDSMAN]);
    expect(damageOn(fought.run.state, "dh1")).toBe(2);
    expect(damageOn(fought.run.state, "dh2")).toBe(0);
    const two = fightEnemy(tableOf(effects), CHAOS, SWORDSMAN, { seats: 2 }, { undefended: true });
    expect(engagedCodes(two.run.state, 1)).toEqual([SWORDSMAN]);
  });
});
describe("300057 Looted Weapons", () => {
  lineSpec("300057:A:2", "When Revealed: attaches to the enemy in play with the highest engagement cost, staged or engaged, and each player adds an Item attachment they control to its loot pile", (effects) => {
    const made = tableOf(effects)({ seats: 1, staging: ["f0"], engaged: [SWORDSMAN], attached: [{ code: BLADE, to: "dh1" }, { code: FAVOR, to: "dh2" }], deck: ["f3"] });
    const done = revealWith(made, LOOTED);
    expect(hostCode(done, LOOTED)).toBe("f0");
    expect(pileOf(done, "f0")).toEqual([BLADE]);
    expect(zoneOf(done, BLADE)).toBe("under");
    expect(zoneOf(done, FAVOR)).toBe("play");
    expect(zoneOf(done, "f3")).toBe("encounterDeck");
  });
  lineSpec("300057:A:2", "When Revealed: with two players each adds one Item they control, the cards stay owned by their seats; with no Item to add the player adds none", (effects) => {
    const made = tableOf(effects)({ seats: 2, engaged: ["f0"], attached: [{ code: BLADE, to: "dh1" }, { code: AXE, to: "dh3" }], deck: ["f3"] });
    const state = updateCard(made.state, idOf(made.state, AXE), { controller: 1 });
    const done = revealWith({ ...made, state }, LOOTED);
    expect(pileOf(done, "f0")).toEqual([BLADE, AXE]);
    expect(done.cards[idOf(done, AXE)]?.owner).toBe(1);
    expect(done.cards[idOf(done, BLADE)]?.owner).toBe(0);
    const noItem = revealWith(tableOf(effects)({ seats: 1, engaged: ["f0"], deck: ["f3"] }), LOOTED);
    expect(pileOf(noItem, "f0")).toEqual([]);
    expect(hostCode(noItem, LOOTED)).toBe("f0");
  });
  lineSpec("300057:A:2", "When Revealed: with no enemy in play it gains surge", (effects) => {
    const done = revealWith(tableOf(effects)({ seats: 1, deck: ["f3"], attached: [{ code: BLADE, to: "dh1" }] }), LOOTED);
    expect(zoneOf(done, "f3")).toBe("staging");
    expect(zoneOf(done, BLADE)).toBe("play");
  });
  lineSpec("300057:A:1", "attached to an enemy it gives +1 Threat and +1 Attack for each attachment card in the enemy's loot pile, and the cards of other types give none", (effects) => {
    const loot = (code: string) => ({ code, to: "f3", loot: true as const });
    const made = tableOf(effects)({ seats: 1, staging: ["f3"], attached: [{ code: LOOTED, to: "f3", encounter: true }], under: [loot(BLADE), loot(AXE), loot(SCOUT), loot(VIGILANT)] });
    expect(statOf(made.state, made.cards, "f3", "threat")).toBe(5);
    expect(statOf(made.state, made.cards, "f3", "attack")).toBe(3);
    const bare = tableOf(effects)({ seats: 1, staging: ["f3"], attached: [{ code: LOOTED, to: "f3", encounter: true }], under: [loot(SCOUT)] });
    expect(statOf(bare.state, bare.cards, "f3", "threat")).toBe(3);
    expect(statOf(bare.state, bare.cards, "f3", "attack")).toBe(1);
  });
});
