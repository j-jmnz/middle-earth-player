// Rules: rr.setup, rr.reveal, rr.forced, rr.response, rr.cannot, rr.cancel, rr.shadow-effects, rr.damage, rr.travel, rr.then, rr.attacks-outside-the-combat-phase, rr.victory (data/rules/entries.json); ledger lines of The Fortress of Nurn (22148 to 22164).
// The printed lines of The Fortress of Nurn, each tested from the line on a table of the scenario (docs/scenarios/vengeance-of-mordor/the-fortress-of-nurn.md, Readings): the Setup's cards under the quest deck and the side quests, the flip of
// Storm the Castle, the cap on Thane Ulchor's damage and the encounter cards. `lineSpec` runs each check again without the line's records and fails a check that still passes (test/harness/line-spec.ts); the card-spec rows are in spec.test.ts.
// The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points; the Castle side quests are the Storm the Castle cards, whose B faces stay hidden until a flip.
import { expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { ruleCause } from "../../../rules/core/cause.ts";
import { placeDamage } from "../../../rules/core/keywords.ts";
import { flagged, updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import { cardsUnder, moveCard } from "../../../rules/core/zones.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { legalIntents, legalTargets } from "../../../rules/engine/reduce.ts";
import { cancelBarred } from "../../../rules/families/encounter/cancel.ts";
import { defeatSideQuest } from "../../../rules/families/sidequests/quest.ts";
import { askCurrentQuest } from "../../../rules/families/wilderland/night.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { costIncrease } from "../../../rules/player/cost-rules.ts";
import { stagingThreat } from "../../../rules/quest/quest.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { begin } from "../../../../test/harness/scene.ts";
import { fight, fightEnemy, finish, idOf, opened, resolveRecords, run, send, statOf, tableFromLayout, where, type Layout } from "../../../../test/harness/scene-kit.ts";

const ULCHOR = "22148";
const STAGE_1 = "22159";
const STAGE_2 = "22160";
const STORMS = ["22161", "22162", "22163", "22164"];
const POWER = ["21066", "21067", "21068", "21069", "21070"];
const tableOf = (effects: readonly Effect[]) => (layout: Layout = {}) => tableFromLayout("the-fortress-of-nurn", { seats: 1, phase: "Quest", ...layout }, { effects });
const cards = (count: number, seat = 0) => Array.from({ length: count }, () => ({ code: "ally", seat }));
const underOf = (state: ScenarioState, code: string) => cardsUnder(state, idOf(state, code));
const damageOn = (state: ScenarioState) => Object.values(state.cards).filter((card) => card.zone === "heroes").reduce((sum, card) => sum + card.damage, 0);
const codesUnder = (state: ScenarioState, code: string) => underOf(state, code).map((id) => state.cards[id]?.code);

// 22159:A:1 the Setup: the deck limit, the Power of Mordor deck, the Guard engaged, the cards under the quest deck and the side quests.
const setupOf = (effects: readonly Effect[], layout: Layout = {}) => {
  const made = tableOf(effects)({ stage: STAGE_1, side: "A", staging: [ULCHOR, ...STORMS], setAside: ["21058"], piles: { powerOfMordorDeck: POWER }, ...layout });
  return { made, state: resolveRecords(made.state, made.ctx, STAGE_1, "setup", idOf(made.state, STAGE_1)).state };
};
const ownedUnderStorms = (state: ScenarioState) => STORMS.reduce((sum, code) => sum + underOf(state, code).filter((id) => state.cards[id]?.owner === 0).length, 0);

lineSpec("22159:A:1", "the Setup limits the decks to 50, lays the Power of Mordor card faceup under each Storm the Castle and 8 of each deck under the quest deck and under each, and engages a Guard", (effects) => {
  const { made, state } = setupOf(effects, { deckOf: cards(60), hand: cards(6) });
  for (const code of STORMS) {
    const held = underOf(state, code);
    expect(held.filter((id) => state.cards[id]?.owner == null && state.cards[id]?.face === "up").length, code).toBe(1);
    expect(held.filter((id) => state.cards[id]?.owner === 0).length, code).toBe(8);
  }
  expect(underOf(state, STAGE_1).length).toBe(8);
  expect(state.piles?.powerOfMordorDeck?.length).toBe(1);
  // 60 in the deck and 6 in the hand: 16 discarded from the top to reach 50, then 40 placed under the five cards.
  expect(state.seats[0]?.discard.length).toBe(16);
  expect((state.seats[0]?.deck.length ?? 0) + underOf(state, STAGE_1).length + ownedUnderStorms(state)).toBe(44);
  expect(made.state.seats[0]?.deck.length).toBe(60);
  expect(state.seats[0]?.engaged.map((id) => state.cards[id]?.code)).toEqual(["21058"]);
});

lineSpec("22159:A:1", "a deck of 50 or fewer is left as it is and a short deck puts all it has", (effects) => {
  const { state } = setupOf(effects, { deckOf: cards(30) });
  expect(state.seats[0]?.discard.length).toBe(0);
  expect(state.seats[0]?.deck.length).toBe(0);
  expect(underOf(state, STAGE_1).length).toBe(8);
});

lineSpec("22159:A:1", "the cards under the quest deck stay under the first stage card when the quest advances, through a save and a replay of the state", (effects) => {
  const { made, state: set } = setupOf(effects, { deckOf: cards(60) });
  const stage = idOf(set, STAGE_1);
  const moved = settle({ ...moveCard(set, stage, { zone: "victory" }), window: null, mode: "stopped" }, made.ctx, []);
  expect(cardsUnder(moved, stage).length).toBe(8);
  const replayed = JSON.parse(JSON.stringify(moved)) as ScenarioState;
  expect(cardsUnder(replayed, stage).length).toBe(8);
  expect(cardsUnder(replayed, idOf(replayed, "22161")).length).toBe(9);
});

// 22148:A:2 X, the Threat of Thane Ulchor.
lineSpec("22148:A:2", "his Threat X is 1 more than the Castle side quests in the victory display, read live, a flipped B face counted too", (effects) => {
  const table = tableOf(effects);
  const threatOf = (layout: Layout, flip: readonly string[] = []) => {
    const made = table({ staging: [ULCHOR], ...layout });
    const flipped = flip.reduce((state, code) => updateCard(state, idOf(state, code), { face: "B" }), made.state);
    return statOf(syncConstants(flipped, made.ctx), made.cards, ULCHOR, "threat");
  };
  expect(threatOf({})).toBe(1);
  expect(threatOf({ victory: ["22161", "22162", "22158"] })).toBe(3);
  expect(threatOf({ victory: ["22161", "22162"] }, ["22161", "22162"])).toBe(3);
});

// 22148:A:3 Ulchor's Forced, after each attack.
lineSpec("22148:A:3", "after Thane Ulchor attacks the first player reveals the top card of the encounter deck", (effects) => {
  const fought = fightEnemy(tableOf(effects), "f0", ULCHOR, { deck: ["f0", "22153", "f0", "f0"] }, { undefended: true });
  expect(where(fought.run.state, "22153")).toBe("staging");
});

// 22149 Soldier of Nurn.
const soldier = (effects: readonly Effect[], layout: Layout = {}) => {
  const made = tableOf(effects)({ engaged: [{ code: "22149", seat: 0 }], ...layout });
  return { made, done: resolveRecords(made.state, made.ctx, "22149", "forced", idOf(made.state, "22149")) };
};
lineSpec("22149:A:1", "after it attacks the player places the only card of his hand facedown under the only Castle side quest, still his", (effects) => {
  const { done } = soldier(effects, { staging: ["22161"], hand: [{ code: "event", seat: 0 }] });
  expect(underOf(done.state, "22161").map((id) => [done.state.cards[id]?.code, done.state.cards[id]?.owner, done.state.cards[id]?.face])).toEqual([["event", 0, "down"]]);
  expect(done.state.seats[0]?.hand.length).toBe(0);
});
lineSpec("22149:A:1", "with no card in hand or no Castle side quest in play nothing is placed", (effects) => {
  expect(underOf(soldier(effects, { staging: ["22161"] }).done.state, "22161").length).toBe(0);
  expect(soldier(effects, { hand: [{ code: "event", seat: 0 }] }).done.state.seats[0]?.hand.length).toBe(1);
  // With a card in hand and a quest the same table places it.
  expect(underOf(soldier(effects, { staging: ["22161"], hand: [{ code: "event", seat: 0 }] }).done.state, "22161").length).toBe(1);
});

const dying = (state: ScenarioState, made: { hero: string }): ScenarioState => updateCard(state, made.hero, { damage: 5 });
lineSpec("22149:A:2", "the Shadow adds 1 Attack and, when the attack destroys a character, the defending player places a hand card under a Castle side quest", (effects) => {
  const fought = fightEnemy(tableOf(effects), "22149", "22151", { staging: ["22161"], hand: [{ code: "event", seat: 0 }] }, { undefended: true, tweak: dying });
  expect(fought.run.state.cards[fought.made.hero]?.zone).not.toBe("heroes");
  expect(codesUnder(fought.run.state, "22161")).toEqual(["event"]);
});
lineSpec("22149:A:2", "the Shadow places nothing when the attack destroys no character", (effects) => {
  const layout = { staging: ["22161"], hand: [{ code: "event", seat: 0 }] };
  const fought = fightEnemy(tableOf(effects), "22149", "f0", layout, { undefended: true });
  const stronger = fightEnemy(tableOf(effects), "22149", "f0", layout, { undefended: true, tweak: dying });
  expect(underOf(fought.run.state, "22161").length).toBe(0);
  expect(underOf(stronger.run.state, "22161").length).toBe(1);
});

// 22150 Easterling Mercenary.
lineSpec("22150:A:1", "the first player chooses one more encounter card revealed or no progress on the current quest this phase", (effects) => {
  const made = tableOf(effects)({ staging: ["22153"], deck: ["22154"] });
  const reveal = resolveRecords(made.state, made.ctx, "22150", "whenRevealed", undefined, () => "reveal");
  expect(where(reveal.state, "22154")).toBe("staging");
  const none = resolveRecords(made.state, made.ctx, "22150", "whenRevealed", undefined, () => "noProgress");
  expect(flagged(none.state, "table", "noQuestProgress")).toBe(true);
  expect(where(none.state, "22154")).toBe("encounterDeck");
});
lineSpec("22150:A:2", "the Shadow gives +1 Attack for each Castle side quest in the victory display", (effects) => {
  const damageWith = (victory: readonly string[]) => {
    const fought = fightEnemy(tableOf(effects), "22150", "f0", { staging: [], victory }, { undefended: true });
    return fought.run.state.cards[fought.made.hero]?.damage ?? 0;
  };
  expect(damageWith(["22161", "22162"]) - damageWith([])).toBe(2);
});

// 22151 Mordor Olog-hai.
lineSpec("22151:A:2", "after it destroys a character its defending player controls that player exhausts a character he controls", (effects) => {
  const fought = fightEnemy(tableOf(effects), "21060", "22151", { play: [{ code: "ally", seat: 0 }], staging: [] }, { undefended: true, tweak: dying });
  expect(fought.run.state.cards[fought.made.hero]?.zone).not.toBe("heroes");
  expect(Object.values(fought.run.state.cards).filter((card) => card.exhausted && (card.zone === "heroes" || card.zone === "play")).length).toBe(1);
});
lineSpec("22151:A:2", "a character of another player (a Sentinel defender) that it destroys does not fire it", (effects) => {
  const made = tableOf(effects)({ seats: 2, engaged: [{ code: "22151", seat: 0 }], play: [{ code: "ally", seat: 0 }, { code: "ally", seat: 1 }] });
  const enemy = idOf(made.state, "22151");
  const allies = Object.values(made.state.cards).filter((card) => card.code === "ally");
  const exhaustedAfter = (controller: number) => {
    const destroyed = allies.find((card) => card.controller === controller)?.id ?? "";
    const steps: never[] = [];
    const state = settle(fireForced({ ...made.state, window: null }, { trigger: "characterDestroyedByAttack", seat: controller, subject: destroyed, other: enemy }, made.ctx, steps), made.ctx, steps);
    return Object.values(finish({ state, steps }, made.ctx).state.cards).filter((card) => card.exhausted && card.zone !== "discard").length;
  };
  // The Olog-hai is engaged with seat 0: a character of its own player fires it, one of seat 1 does not.
  expect(exhaustedAfter(0)).toBe(1);
  expect(exhaustedAfter(1)).toBe(0);
});

// 22152 Guard Dogs.
lineSpec("22152:A:2", "after it engages a player it deals 1 damage to a character that player controls", (effects) => {
  const made = tableOf(effects)({ engaged: [{ code: "22152", seat: 0 }] });
  const done = resolveRecords(made.state, made.ctx, "22152", "forced", idOf(made.state, "22152"));
  expect(damageOn(done.state) + Object.values(done.state.cards).filter((card) => card.zone === "play").reduce((sum, card) => sum + card.damage, 0)).toBe(1);
});
lineSpec("22152:A:3", "the Shadow puts it into play engaged with the defending player", (effects) => {
  const fought = fightEnemy(tableOf(effects), "22152", "22151", { staging: [] }, { undefended: true });
  expect(fought.run.state.seats[0]?.engaged).toContain(idOf(fought.run.state, "22152"));
});

// 22153 Fortress Walls and 22154 Guard Tower.
lineSpec("22153:A:1", "while it is in the staging area each ally costs 1 more to play", (effects) => {
  const made = tableOf(effects)({ staging: ["22153"], hand: [{ code: "ally", seat: 0 }] });
  const state = syncConstants(made.state, made.ctx);
  expect(costIncrease(state, state.seats[0]?.hand[0] ?? "", 0, made.ctx)).toBe(1);
  const away = tableOf(effects)({ hand: [{ code: "ally", seat: 0 }] });
  expect(costIncrease(syncConstants(away.state, away.ctx), away.state.seats[0]?.hand[0] ?? "", 0, away.ctx)).toBe(0);
});
lineSpec("22153:A:2", "Travel: each player places a card from his hand facedown under a Castle side quest", (effects) => {
  const made = tableOf(effects)({ seats: 2, staging: ["22153", "22161"], hand: [{ code: "event", seat: 0 }, { code: "ally", seat: 1 }] });
  const done = resolveRecords(made.state, made.ctx, "22153", "travel", idOf(made.state, "22153"));
  expect(underOf(done.state, "22161").map((id) => done.state.cards[id]?.owner).sort()).toEqual([0, 1]);
});
const canTravelTo = (made: ReturnType<ReturnType<typeof tableOf>>, state: ScenarioState, code: string): boolean => legalTargets(state, { type: "Travel" }, made.ctx).includes(idOf(state, code));
lineSpec("22153:A:2", "the players cannot travel there while a player has no card in hand or no Castle side quest is in play (rr.travel)", (effects) => {
  const travelling = (layout: Layout) => {
    const made = tableOf(effects)({ phase: "Travel", seats: 2, staging: ["22153"], ...layout });
    return canTravelTo(made, opened(made).state, "22153");
  };
  const both = [{ code: "event", seat: 0 }, { code: "ally", seat: 1 }];
  expect(travelling({ staging: ["22153", "22161"], hand: both })).toBe(true);
  expect(travelling({ staging: ["22153", "22161"], hand: [{ code: "event", seat: 0 }] })).toBe(false);
  expect(travelling({ hand: both })).toBe(false);
});
lineSpec("22154:A:1", "while it is in the staging area player card effects cannot draw cards or gain resources", (effects) => {
  const made = tableOf(effects)({ staging: ["22154"] });
  const state = syncConstants(made.state, made.ctx);
  expect([flagged(state, "table", "cannotDrawByPlayerCard"), flagged(state, "table", "cannotGainResourcesByPlayerCard")]).toEqual([true, true]);
});
lineSpec("22154:A:2", "Travel: each player exhausts a character he controls", (effects) => {
  const made = tableOf(effects)({ staging: ["22154"] });
  const done = resolveRecords(made.state, made.ctx, "22154", "travel", idOf(made.state, "22154"));
  expect(Object.values(done.state.cards).filter((card) => card.exhausted && card.zone === "heroes").length).toBe(1);
});
lineSpec("22154:A:2", "the players cannot travel there while a player has no ready character (rr.travel)", (effects) => {
  const made = tableOf(effects)({ phase: "Travel", staging: ["22154"] });
  const ready = opened(made).state;
  const tired = [made.hero, made.hero2].reduce((state, id) => (state.cards[id] ? updateCard(state, id, { exhausted: true }) : state), ready);
  expect(canTravelTo(made, ready, "22154")).toBe(true);
  expect(canTravelTo(made, tired, "22154")).toBe(false);
});

// 22155 Plaza of Nurn and 22156 Determined Defense: the Castle side quests of the victory display.
lineSpec("22155:A:1", "X is 1 more than the Castle side quests in the victory display", (effects) => {
  const damaged = (victory: readonly string[]) => {
    const made = tableOf(effects)({ staging: ["22155"], victory });
    return damageOn(resolveRecords(made.state, made.ctx, "22155", "travel", idOf(made.state, "22155")).state);
  };
  expect(damaged([])).toBe(1);
  expect(damaged(["22161"])).toBe(2);
});
lineSpec("22155:A:2", "Travel: each player assigns X damage among the characters he controls", (effects) => {
  const made = tableOf(effects)({ seats: 2, staging: ["22155"], victory: ["22161"] });
  const done = resolveRecords(made.state, made.ctx, "22155", "travel", idOf(made.state, "22155"));
  const hurt = (seat: number) => Object.values(done.state.cards).filter((card) => card.zone === "heroes" && card.controller === seat).reduce((sum, card) => sum + card.damage, 0);
  expect([hurt(0), hurt(1)]).toEqual([2, 2]);
});
lineSpec("22156:A:1", "until the end of the phase 2 Threat and 2 more for each Castle side quest in the victory display are added to the staging area", (effects) => {
  const base = tableOf(effects)({ staging: ["22153"] });
  const none = resolveRecords(base.state, base.ctx, "22156", "whenRevealed");
  const two = tableOf(effects)({ staging: ["22153"], victory: ["22161", "22162"] });
  const done = resolveRecords(two.state, two.ctx, "22156", "whenRevealed");
  expect(stagingThreat(done.state, two.cards) - stagingThreat(none.state, base.cards)).toBe(4);
  expect(stagingThreat(none.state, base.cards) - stagingThreat(base.state, base.cards)).toBe(2);
});
lineSpec("22156:A:2", "the Shadow has the defending player exhaust a character he controls", (effects) => {
  const fought = fightEnemy(tableOf(effects), "22156", "f0", { staging: [] }, { undefended: true });
  expect(Object.values(fought.run.state.cards).filter((card) => card.exhausted && card.zone === "heroes").length).toBeGreaterThanOrEqual(1);
});

// 22157 The Dark Lord's Reach.
lineSpec("22157:A:1", "1 damage to each exhausted character, then an attachment is discarded from each character damaged, and from none that took no damage", (effects) => {
  const table = tableOf(effects);
  const hurt = table({ play: [{ code: "ally", seat: 0 }, { code: "ally", seat: 0 }], attached: [{ code: "attachment", to: "ally" }], exhaustedCards: ["ally"] });
  const done = resolveRecords(hurt.state, hurt.ctx, "22157", "whenRevealed");
  expect(Object.values(done.state.cards).filter((card) => card.code === "ally").map((card) => card.damage)).toEqual([1, 1]);
  expect(Object.values(done.state.cards).filter((card) => card.code === "attachment" && card.zone === "discard").length).toBe(1);
  const spared = table({ play: [{ code: "ally", seat: 0 }], attached: [{ code: "attachment", to: "ally" }] });
  const kept = resolveRecords(spared.state, spared.ctx, "22157", "whenRevealed");
  expect(Object.values(kept.state.cards).filter((card) => card.code === "attachment" && card.zone === "discard").length).toBe(0);
});
lineSpec("22157:A:2", "the Shadow has the defending player discard an attachment he controls", (effects) => {
  const made = tableOf(effects)({ play: [{ code: "ally", seat: 0 }], attached: [{ code: "attachment", to: "ally" }] });
  const done = resolveRecords(made.state, made.ctx, "22157", "shadow");
  expect(Object.values(done.state.cards).filter((card) => card.code === "attachment" && card.zone === "discard").length).toBe(1);
});

// 22158 The Dungeons of Dol Rhugar.
lineSpec("22158:A:2", "no more than 4 progress can be placed on the current quest each round", (effects) => {
  const made = tableOf(effects)({ staging: ["22158"] });
  expect(flagged(syncConstants(made.state, made.ctx), "table", "questProgressCap")).toBe(true);
});
const defeated = (made: { state: ScenarioState; ctx: ReturnType<ReturnType<typeof tableOf>>["ctx"] }, code: string): ScenarioState => {
  const state = syncConstants({ ...made.state, window: null, mode: "stopped" }, made.ctx);
  return settle(defeatSideQuest(state, idOf(state, code), made.ctx, []), made.ctx, []);
};
lineSpec("22158:A:3", "when it is defeated the first player chooses a Castle side quest and each player adds 1 facedown card under it to his hand", (effects) => {
  const made = tableOf(effects)({
    seats: 2,
    staging: ["22158", "22161"],
    under: [{ code: "21068", to: "22161", up: true }, { code: "event", to: "22161", owner: 0 }, { code: "ally", to: "22161", owner: 1 }],
  });
  const after = defeated(made, "22158");
  // A Response is the player's to use (rr.response): the window offers it, and the first player may pass.
  const trigger = { type: "Trigger", cardId: idOf(after, "22158"), effectId: "22158:response:1" } as const;
  expect(legalIntents(after, made.ctx)).toContainEqual(trigger);
  const state = finish({ state: settle(send({ state: after, steps: [] }, trigger, made.ctx).state, made.ctx, []), steps: [] }, made.ctx).state;
  expect(state.seats.map((seat) => seat.hand.map((id) => state.cards[id]?.code))).toEqual([["event"], ["ally"]]);
  expect(where(state, "21068")).toBe("under");
});
lineSpec("22158:A:3", "the Response is offered only while a Castle side quest is in play", (effects) => {
  const offered = (staging: readonly string[]) => {
    const made = tableOf(effects)({ staging });
    return legalIntents(defeated(made, "22158"), made.ctx).some((intent) => intent.type === "Trigger" && intent.effectId === "22158:response:1");
  };
  expect(offered(["22158", "22161"])).toBe(true);
  expect(offered(["22158"])).toBe(false);
});

// 22159 Assault on Dol Rhugar, stage 1B.
const stage1 = (effects: readonly Effect[], layout: Layout = {}) => tableOf(effects)({ stage: STAGE_1, side: "B", staging: [ULCHOR, "22161", "22162"], ...layout });
lineSpec("22159:B:2", "with 3 progress it cannot be the current quest and the first player is not offered the main quest", (effects) => {
  const optionsOf = (progress: number) => {
    const made = stage1(effects, { progress });
    const state = syncConstants({ ...made.state, sideQuests: true, window: null }, made.ctx);
    const asked = settle({ ...(askCurrentQuest(state, made.ctx, []) ?? state), window: null }, made.ctx, []);
    return asked.window?.kind === "choose" ? asked.window.options : [];
  };
  const barred = stage1(effects, { progress: 3 });
  expect(flagged(syncConstants(barred.state, barred.ctx), idOf(barred.state, STAGE_1), "cannotBeCurrentQuest")).toBe(true);
  expect(optionsOf(3)).not.toContain("main");
  expect(optionsOf(2)[0]).toBe("main");
});
lineSpec("22159:B:3", "a full stage waits for the end of the round with 3 Castle side quests in the victory display and advances then", (effects) => {
  const advanced = (victory: readonly string[], face?: "B") => {
    const made = stage1(effects, { phase: "Refresh", progress: 3, victory });
    const shown = face ? victory.reduce((state, code) => updateCard(state, idOf(state, code), { face }), made.state) : made.state;
    return settle(syncConstants({ ...shown, window: null }, made.ctx), made.ctx, []).questStage !== idOf(made.state, STAGE_1);
  };
  expect(advanced(["22161", "22162", "22163"])).toBe(true);
  expect(advanced(["22161", "22162"])).toBe(false);
  // A flipped B face prints the trait Castle too.
  expect(advanced(["22161", "22162", "22163"], "B")).toBe(true);
});

// 22160 The Final Confrontation, stage 2.
const start2 = (effects: readonly Effect[], layout: Layout = {}) => {
  const made = tableOf(effects)({ stage: STAGE_2, side: "A", staging: [ULCHOR], ...layout });
  return { made, done: resolveRecords(made.state, made.ctx, STAGE_2, "whenRevealed", idOf(made.state, STAGE_2), undefined, false) };
};
lineSpec("22160:A:1", "the top Power of Mordor card is revealed, the discard pile is shuffled in and Thane Ulchor attacks, his Forced effect revealing the top card after the attack", (effects) => {
  const { made, done } = start2(effects, { piles: { powerOfMordorDeck: ["21069"] }, discard: [], deck: ["22153"] });
  const fought = fight(made, done, (state) => where(state, "22153") === "staging");
  expect(where(fought.state, "21069")).toBe("staging");
  expect(where(fought.state, "22153")).toBe("staging");
  expect(fought.state.pendingAttack).toBeFalsy();
});
lineSpec("22160:A:1", "an empty Power of Mordor deck reveals nothing and Ulchor still attacks", (effects) => {
  const { made, done } = start2(effects, { piles: { powerOfMordorDeck: [] }, deck: ["f0", "22153", "f0"] });
  expect(done.state.lost).toBeFalsy();
  // Thane Ulchor strikes with the first card as his shadow; his Forced effect then reveals the second.
  const after = fight(made, done, (state) => where(state, "22153") === "staging").state;
  expect(where(after, "22153")).toBe("staging");
  expect(Object.values(after.cards).filter((card) => card.code === "f0" && card.zone === "encounterDiscard").length).toBe(1);
});
lineSpec("22160:B:1", "encounter card effects cannot be canceled, a whole card or a Shadow included", (effects) => {
  const made = tableOf(effects)({ stage: STAGE_2, side: "B", staging: [ULCHOR] });
  const state = syncConstants(made.state, made.ctx);
  const cancel = { id: "x", cardCode: "x", lines: [], timing: "response", instructions: [{ verb: "CancelEffect" }] } as unknown as Effect;
  const barred = (trigger: "whenRevealedPending" | "shadowPending" | "encounterRevealed") => cancelBarred(state, { trigger, seat: 0 }, cancel);
  expect([flagged(state, "table", "encounterUncancelable"), barred("whenRevealedPending"), barred("shadowPending"), barred("encounterRevealed")]).toEqual([true, true, true, true]);
});
lineSpec("22160:B:2", "the damage on Thane Ulchor cannot exceed the progress on the stage, read live; with none he takes none", (effects) => {
  const damaged = (progress: number, amount: number) => {
    const made = tableOf(effects)({ stage: STAGE_2, side: "B", progress, staging: [ULCHOR] });
    const state = syncConstants(made.state, made.ctx);
    const ulchor = idOf(state, ULCHOR);
    return placeDamage(state, ulchor, amount, made.ctx.cards, [], "framework", ruleCause("test")).cards[ulchor]?.damage;
  };
  expect(damaged(0, 5)).toBe(0);
  expect(damaged(4, 3)).toBe(3);
  expect(damaged(4, 9)).toBe(4);
  const made = tableOf(effects)({ stage: STAGE_2, side: "B", progress: 2, engaged: [{ code: ULCHOR, seat: 0 }] });
  const ulchor = idOf(made.state, ULCHOR);
  const first = placeDamage(syncConstants(made.state, made.ctx), ulchor, 9, made.ctx.cards, [], "framework", ruleCause("test"));
  expect(first.cards[ulchor]?.damage).toBe(2);
  const more = syncConstants(updateCard(first, first.questStage ?? "", { progress: 7 }), made.ctx);
  expect(placeDamage(more, ulchor, 9, made.ctx.cards, [], "framework", ruleCause("test")).cards[ulchor]?.damage).toBe(7);
});
lineSpec("22160:B:3", "a full stage does not win the game and Thane Ulchor's defeat does", (effects) => {
  const made = tableOf(effects)({ stage: STAGE_2, side: "B", progress: 12, staging: [ULCHOR] });
  const full = settle(syncConstants({ ...made.state, window: null, mode: "stopped" }, made.ctx), made.ctx, []);
  expect(full.stageCleared).toBeFalsy();
  expect(full.questStage).toBe(idOf(full, STAGE_2));
  const dead = settle(placeDamage(full, idOf(full, ULCHOR), 12, made.ctx.cards, [], "framework", ruleCause("test")), made.ctx, []);
  expect(dead.stageCleared).toBe(true);
});

// 22161 to 22164 Storm the Castle. A:1 is a record with no step: a card under another is out of play whatever the record says.
const underStorm = (effects: readonly Effect[], storm: string) => {
  const made = tableOf(effects)({ staging: [storm], hand: [{ code: "ally", seat: 0 }], under: [{ code: "22153", to: storm, up: true }] });
  const state = syncConstants(made.state, made.ctx);
  return { under: where(state, "22153") === "under", cost: costIncrease(state, state.seats[0]?.hand[0] ?? "", 0, made.ctx) };
};
const NOT_IN_PLAY = "the faceup encounter card underneath this quest is not in play: its Constant effect holds nothing";
it("22161:A:1 " + NOT_IN_PLAY, () => expect(underStorm(EFFECTS, "22161")).toEqual({ under: true, cost: 0 }));
it("22162:A:1 " + NOT_IN_PLAY, () => expect(underStorm(EFFECTS, "22162")).toEqual({ under: true, cost: 0 }));
it("22163:A:1 " + NOT_IN_PLAY, () => expect(underStorm(EFFECTS, "22163")).toEqual({ under: true, cost: 0 }));
it("22164:A:1 " + NOT_IN_PLAY, () => expect(underStorm(EFFECTS, "22164")).toEqual({ under: true, cost: 0 }));

// The quest becomes the current quest: the faceup card under it is revealed, then it flips and its B side resolves.
const current = (effects: readonly Effect[], code: string, layout: Layout = {}) => {
  const made = tableOf(effects)({ staging: [code], under: [{ code: "21068", to: code, up: true }, { code: "ally", to: code, owner: 0 }], ...layout });
  const quest = idOf(made.state, code);
  const state = finish({ state: run(made, opened(made).state, { verb: "MakeCurrentQuest", card: quest }), steps: [] }, made.ctx).state;
  return { made, quest, state };
};
const becomesCurrent = (effects: readonly Effect[], code: string, kept = [0]) => {
  const { state, quest } = current(effects, code);
  expect(where(state, "21068")).toBe("staging");
  expect(state.cards[quest]?.face).toBe("B");
  expect(state.cards[quest]?.zone).toBe("staging");
  expect(underOf(state, code).map((id) => state.cards[id]?.owner)).toEqual(kept);
};
lineSpec("22161:A:2", "when it becomes the current quest the faceup card under it is revealed, then it flips and stays the current quest until the end of the phase", (effects) => {
  becomesCurrent(effects, "22161");
  const { quest, state } = current(effects, "22161");
  expect(state.modifiers.some((modifier) => modifier.stat === "currentQuest" && modifier.sourceId === quest && modifier.until === "endOfPhase")).toBe(true);
});
lineSpec("22162:A:2", "when it becomes the current quest the faceup card under it is revealed, then it flips", (effects) => becomesCurrent(effects, "22162"));
lineSpec("22163:A:2", "when it becomes the current quest the faceup card under it is revealed, then it flips", (effects) => becomesCurrent(effects, "22163", []));
lineSpec("22164:A:2", "when it becomes the current quest the faceup card under it is revealed, then it flips", (effects) => becomesCurrent(effects, "22164"));

lineSpec("22161:B:1", "discards from the top of the encounter deck until one enemy per player is discarded and adds that enemy to the staging area, stopping with the deck empty", (effects) => {
  const { state } = current(effects, "22161", { deck: ["22153", "22154", "22151", "22152"] });
  expect(where(state, "22151")).toBe("staging");
  expect(where(state, "22153")).toBe("encounterDiscard");
  expect(where(state, "22152")).toBe("encounterDeck");
  const empty = current(effects, "22161", { deck: ["22153"], discard: ["22151"] }).state;
  expect(empty.encounterDeck.length).toBe(0);
  expect(where(empty, "22151")).toBe("encounterDiscard");
  expect(where(empty, "22153")).toBe("encounterDiscard");
});
lineSpec("22162:B:1", "deals 1 damage to each character in play", (effects) => {
  const { state } = current(effects, "22162", { play: [{ code: "ally", seat: 0 }] });
  expect(damageOn(state)).toBe(2);
  expect(Object.values(state.cards).filter((card) => card.code === "ally" && card.zone === "play").every((card) => card.damage === 1)).toBe(true);
});
const flipped163 = (effects: readonly Effect[], layout: Layout) => {
  const made = tableOf(effects)({ staging: ["22163"], ...layout });
  const quest = idOf(made.state, "22163");
  return finish({ state: run(made, opened(made).state, { verb: "MakeCurrentQuest", card: quest }), steps: [] }, made.ctx).state;
};
lineSpec("22163:B:1", "randomly discards 4 of the player's cards under it, then each card he controls or holds with the title of one of them", (effects) => {
  const state = flipped163(effects, {
    under: [{ code: "21068", to: "22163", up: true }, ...Array.from({ length: 6 }, (_, at) => ({ code: at < 5 ? "ally" : "event", to: "22163", owner: 0 }))],
    hand: [{ code: "ally", seat: 0 }, { code: "event", seat: 0 }],
  });
  expect(underOf(state, "22163").filter((id) => state.cards[id]?.owner === 0).length).toBe(2);
  expect(state.seats[0]?.hand.filter((id) => state.cards[id]?.code === "ally").length).toBe(0);
});
lineSpec("22163:B:1", "the title match reads the cards just discarded from under the quest, not cards from the deck", (effects) => {
  const state = flipped163(effects, {
    under: [{ code: "21068", to: "22163", up: true }, ...Array.from({ length: 4 }, () => ({ code: "ally", to: "22163", owner: 0 }))],
    hand: [{ code: "event", seat: 0 }, { code: "ally", seat: 0 }],
    deckOf: [{ code: "event", seat: 0 }],
  });
  expect(state.seats[0]?.hand.map((id) => state.cards[id]?.code)).toEqual(["event"]);
});
lineSpec("22164:B:1", "discards from the top of the encounter deck until one location per player is discarded and adds it to the staging area", (effects) => {
  const { state } = current(effects, "22164", { deck: ["22151", "22153", "22154"] });
  expect(where(state, "22153")).toBe("staging");
  expect(where(state, "22151")).toBe("encounterDiscard");
});

// B:2 when a Storm the Castle is defeated each player shuffles his cards under it into his deck, then draws 1 card (a player with none of his under it draws nothing, rr.then).
const stormDefeated = (effects: readonly Effect[], code: string, owned: readonly number[]) => {
  const made = tableOf(effects)({
    seats: 2,
    staging: [code],
    under: [{ code: "21068", to: code, up: true }, ...owned.map((owner) => ({ code: owner === 0 ? "event" : "ally", to: code, owner }))],
    deckOf: [{ code: "filler", seat: 0 }, { code: "filler", seat: 1 }],
  });
  return defeated({ ...made, state: updateCard(made.state, idOf(made.state, code), { face: "B" }) }, code);
};
const shuffledBack = (effects: readonly Effect[], code: string) => {
  const state = stormDefeated(effects, code, [0, 1, 1]);
  expect(state.seats.map((seat) => seat.hand.length)).toEqual([1, 1]);
  expect(state.seats.map((seat) => seat.deck.length)).toEqual([1, 2]);
  expect(where(state, "21068")).toBe("under");
  expect(state.victory.includes(idOf(state, code))).toBe(true);
};
lineSpec("22161:B:2", "each player shuffles his cards under it into his deck, leaves the Power of Mordor card and draws 1 card", (effects) => shuffledBack(effects, "22161"));
lineSpec("22162:B:2", "each player shuffles his cards under it into his deck, leaves the Power of Mordor card and draws 1 card", (effects) => shuffledBack(effects, "22162"));
lineSpec("22163:B:2", "each player shuffles his cards under it into his deck, leaves the Power of Mordor card and draws 1 card", (effects) => shuffledBack(effects, "22163"));
lineSpec("22164:B:2", "each player shuffles his cards under it into his deck, leaves the Power of Mordor card and draws 1 card", (effects) => shuffledBack(effects, "22164"));
lineSpec("22164:B:2", "a player with no card of his under it draws nothing (rr.then)", (effects) => {
  expect(stormDefeated(effects, "22164", [1]).seats.map((seat) => seat.hand.length)).toEqual([0, 1]);
});

lineSpec("22148:A:3", "the Forced effect follows a cancelled attack too", (effects) => {
  const made = tableOf(effects)({ phase: "Encounter", engaged: [{ code: ULCHOR, seat: 0 }], deck: ["f0", "22153", "f0"], hand: ["filler", "filler"] });
  let current = send(begin(syncConstants(made.state, made.ctx)), { type: "DeclineEngage" }, made.ctx);
  for (let guard = 0; guard < 30 && current.state.window?.kind !== "defense"; guard += 1) {
    const pass = legalIntents(current.state, made.ctx).find((intent) => intent.type === "Pass" || intent.type === "DeclineAttack" || intent.type === "DeclineEngage");
    if (!pass) break;
    current = send(current, pass, made.ctx);
  }
  expect(current.state.window?.kind).toBe("defense");
  const cancelled = run(made, current.state, { verb: "CancelAttack" });
  const over = fight(made, { state: cancelled, steps: [] }, (state) => state.pendingAttack == null && state.resolvedAttacks.length > 0);
  const done = finish(over, made.ctx);
  expect(where(done.state, "22153")).toBe("staging");
  expect(damageOn(done.state)).toBe(0);
});
