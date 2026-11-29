// Rules: rr.setup, rr.reveal, rr.forced, rr.cannot, rr.shadow-effects, rr.damage, rr.attacks-outside-the-combat-phase (data/rules/entries.json); ledger lines of The Fortress of Nurn (22148 to 22164).
// The mordor family's verbs of The Fortress of Nurn on a table of that scenario (docs/scenarios/vengeance-of-mordor/the-fortress-of-nurn.md, Readings): the Setup's cards under the quest deck and the side quests, the flip of Storm the Castle, the cap on Thane Ulchor's damage and the reads of the risks the design left open.
import { describe, expect, it } from "vitest";

import { ruleCause } from "../../core/cause.ts";
import { placeDamage } from "../../core/keywords.ts";
import { flagged, updateCard, type ScenarioState } from "../../core/state.ts";
import { cardsUnder, moveCard } from "../../core/zones.ts";
import { stagingThreat } from "../../quest/quest.ts";
import { costIncrease } from "../../player/cost-rules.ts";
import { defeatSideQuest } from "../sidequests/quest.ts";
import { settle } from "../../engine/machine.ts";
import { syncConstants } from "../../interpret/constants.ts";
import { askCurrentQuest } from "../wilderland/night.ts";
import { fight, fightEnemy, finish, idOf, legalIntents, send, opened, resolveRecords, run, statOf, tableFromLayout, where, type Layout } from "../../../../test/harness/scene-kit.ts";

const ULCHOR = "22148";
const STAGE_1 = "22159";
const STAGE_2 = "22160";
const STORMS = ["22161", "22162", "22163", "22164"];
const POWER = ["21066", "21067", "21068", "21069", "21070"];
const table = (layout: Layout = {}) => tableFromLayout("the-fortress-of-nurn", { seats: 1, phase: "Quest", ...layout });
const cards = (count: number, seat = 0) => Array.from({ length: count }, () => ({ code: "ally", seat }));
const underOf = (state: ScenarioState, code: string) => cardsUnder(state, idOf(state, code));

describe("the Setup of Assault on Dol Rhugar (22159:A:1)", () => {
  const setup = (layout: Layout = {}) => {
    const made = table({ stage: STAGE_1, side: "A", staging: [ULCHOR, ...STORMS], setAside: ["21058"], piles: { powerOfMordorDeck: POWER }, ...layout });
    return { made, state: resolveRecords(made.state, made.ctx, STAGE_1, "setup", idOf(made.state, STAGE_1)).state };
  };

  it("lays the top Power of Mordor card faceup under each Storm the Castle, and 8 of each deck under the quest deck and under each", () => {
    const { made, state } = setup({ deckOf: cards(60) });
    for (const code of STORMS) {
      const held = underOf(state, code);
      expect(held.filter((id) => state.cards[id]?.owner == null && state.cards[id]?.face === "up").length, code).toBe(1);
      expect(held.filter((id) => state.cards[id]?.owner === 0).length, code).toBe(8);
    }
    expect(underOf(state, STAGE_1).length).toBe(8);
    expect(state.piles?.powerOfMordorDeck?.length).toBe(1);
    expect(state.seats[0]?.deck.length).toBe(10);
    expect(made.state.seats[0]?.deck.length).toBe(60);
  });

  it("limits a deck of more than 50 cards, hand counted, by discarding from the top, and leaves a smaller one", () => {
    const big = setup({ deckOf: cards(60), hand: cards(6) });
    expect(big.state.seats[0]?.discard.length).toBe(16);
    expect((big.state.seats[0]?.deck.length ?? 0) + underOf(big.state, STAGE_1).length + STORMS.reduce((sum, code) => sum + underOf(big.state, code).filter((id) => big.state.cards[id]?.owner === 0).length, 0)).toBe(44);
    const small = setup({ deckOf: cards(30) });
    expect(small.state.seats[0]?.discard.length).toBe(0);
    expect(small.state.seats[0]?.deck.length).toBe(0);
    expect(underOf(small.state, STAGE_1).length).toBe(8);
  });

  it("puts 1 Ulchor's Guard into play engaged with each player", () => {
    const { state } = setup({ deckOf: cards(60) });
    expect(state.seats[0]?.engaged.map((id) => state.cards[id]?.code)).toEqual(["21058"]);
  });
});

describe("Thane Ulchor (22148:A:2): X is 1 more than the Castle side quests in the victory display", () => {
  it("reads his Threat live", () => {
    const none = table({ staging: [ULCHOR] });
    expect(statOf(syncConstants(none.state, none.ctx), none.cards, ULCHOR, "threat")).toBe(1);
    const two = table({ staging: [ULCHOR], victory: ["22161", "22162", "22158"] });
    expect(statOf(syncConstants(two.state, two.ctx), two.cards, ULCHOR, "threat")).toBe(3);
  });
});

describe("Storm the Castle (22161:A:2): the faceup card under it is revealed, then it flips and its B side resolves", () => {
  const current = (code: string, layout: Layout = {}) => {
    const made = table({ staging: [code], under: [{ code: "21068", to: code, up: true }, { code: "ally", to: code, owner: 0 }], ...layout });
    const quest = idOf(made.state, code);
    const state = finish({ state: run(made, opened(made).state, { verb: "MakeCurrentQuest", card: quest }), steps: [] }, made.ctx).state;
    return { made, quest, state };
  };

  it("reveals the Power of Mordor card, keeps the player's card under it and turns to side B", () => {
    const { quest, state } = current("22162");
    expect(where(state, "21068")).toBe("staging");
    expect(state.cards[quest]?.face).toBe("B");
    expect(underOf(state, "22162").map((id) => state.cards[id]?.owner)).toEqual([0]);
    expect(state.cards[quest]?.zone).toBe("staging");
  });

  it("22161 discards from the top of the encounter deck until one enemy per player is discarded and adds it to the staging area", () => {
    const { state } = current("22161", { deck: ["22153", "22154", "22151", "22152"] });
    expect(where(state, "22151")).toBe("staging");
    expect(where(state, "22153")).toBe("encounterDiscard");
    expect(where(state, "22152")).toBe("encounterDeck");
  });

  it("22161 stops with the encounter deck empty and refills nothing", () => {
    const { state } = current("22161", { deck: ["22153"], discard: ["22151"] });
    expect(state.encounterDeck.length).toBe(0);
    expect(where(state, "22153")).toBe("encounterDiscard");
    expect(where(state, "22151")).toBe("encounterDiscard");
  });

  it("22164 adds a location per player", () => {
    const { state } = current("22164", { deck: ["22151", "22153", "22154"] });
    expect(where(state, "22153")).toBe("staging");
    expect(where(state, "22151")).toBe("encounterDiscard");
  });

  it("22163 randomly discards 4 of the player's cards under it, and the copies the player holds", () => {
    const made = table({
      staging: ["22163"],
      under: [{ code: "21068", to: "22163", up: true }, ...Array.from({ length: 6 }, (_, at) => ({ code: at < 5 ? "ally" : "event", to: "22163", owner: 0 }))],
      hand: [{ code: "ally", seat: 0 }, { code: "event", seat: 0 }],
    });
    const quest = idOf(made.state, "22163");
    const state = finish({ state: run(made, opened(made).state, { verb: "MakeCurrentQuest", card: quest }), steps: [] }, made.ctx).state;
    expect(underOf(state, "22163").filter((id) => state.cards[id]?.owner === 0).length).toBe(2);
    expect(state.seats[0]?.hand.filter((id) => state.cards[id]?.code === "ally").length).toBe(0);
  });
});

describe("The Final Confrontation (22160:A:1) and Thane Ulchor's Forced effect (22148:A:3)", () => {
  const start = (layout: Layout = {}) => {
    const made = table({ stage: STAGE_2, side: "A", staging: [ULCHOR], ...layout });
    const done = resolveRecords(made.state, made.ctx, STAGE_2, "whenRevealed", idOf(made.state, STAGE_2), undefined, false);
    return { made, done };
  };

  it("reveals the Power of Mordor card, shuffles the discard pile in and has Ulchor attack; his Forced effect reveals the top card after the attack", () => {
    const { made, done } = start({ piles: { powerOfMordorDeck: ["21069"] }, discard: [], deck: ["22153"] });
    const fought = fight(made, done, (state) => where(state, "22153") === "staging");
    expect(where(fought.state, "21069")).toBe("staging");
    expect(where(fought.state, "22153")).toBe("staging");
    expect(fought.state.pendingAttack).toBeFalsy();
  });

  it("an empty Power of Mordor deck reveals nothing and loses nothing", () => {
    const { done } = start({ piles: { powerOfMordorDeck: [] } });
    expect(done.state.lost).toBeFalsy();
  });
});

describe("Soldier of Nurn (22149:A:1, 22149:A:2) and Fortress Walls (22153:A:2): a hand card goes facedown under a Castle side quest", () => {
  it("the Forced effect places the only card of the hand under the only Castle side quest, still the player's", () => {
    const made = table({ engaged: [{ code: "22149", seat: 0 }], staging: ["22161"], hand: [{ code: "event", seat: 0 }] });
    const soldier = idOf(made.state, "22149");
    const done = resolveRecords(made.state, made.ctx, "22149", "forced", soldier);
    const held = underOf(done.state, "22161");
    expect(held.map((id) => [done.state.cards[id]?.code, done.state.cards[id]?.owner, done.state.cards[id]?.face])).toEqual([["event", 0, "down"]]);
    expect(done.state.seats[0]?.hand.length).toBe(0);
  });

  it("with no card in hand or no Castle side quest in play nothing is placed", () => {
    const empty = table({ engaged: [{ code: "22149", seat: 0 }], staging: ["22161"] });
    expect(underOf(resolveRecords(empty.state, empty.ctx, "22149", "forced", idOf(empty.state, "22149")).state, "22161").length).toBe(0);
    const none = table({ engaged: [{ code: "22149", seat: 0 }], hand: [{ code: "event", seat: 0 }] });
    const done = resolveRecords(none.state, none.ctx, "22149", "forced", idOf(none.state, "22149"));
    expect(done.state.seats[0]?.hand.length).toBe(1);
  });

  it("Fortress Walls' Travel effect places a card for each player", () => {
    const made = table({ seats: 2, staging: ["22153", "22161"], hand: [{ code: "event", seat: 0 }, { code: "ally", seat: 1 }] });
    const done = resolveRecords(made.state, made.ctx, "22153", "travel", idOf(made.state, "22153"));
    expect(underOf(done.state, "22161").map((id) => done.state.cards[id]?.owner).sort()).toEqual([0, 1]);
  });
});

describe("Guard Dogs (22152:A:2, 22152:A:3): put into play engaged by a Shadow, they deal 1 damage to a character", () => {
  it("the Shadow engages the Dogs with the defending player and the engagement is heard", () => {
    const fought = fightEnemy(table, "22152", "22151", { staging: [] }, { undefended: true });
    const dogs = idOf(fought.run.state, "22152");
    expect(fought.run.state.seats[0]?.engaged).toContain(dogs);
    const damage = (state: ScenarioState) => Object.values(state.cards).filter((card) => card.zone === "heroes").reduce((sum, card) => sum + card.damage, 0);
    // The Olog-hai's attack lands on the hero; the Dogs add 1 damage to a character.
    expect(damage(fought.run.state) - damage(fought.start)).toBeGreaterThanOrEqual(1);
  });
});

describe("Mordor Olog-hai (22151:A:2) and Soldier of Nurn (22149:A:2)", () => {
  const dying = (state: ScenarioState, made: { hero: string }): ScenarioState => updateCard(state, made.hero, { damage: 5 });

  it("the Olog-hai exhausts a character the player controls after it destroys one", () => {
    const fought = fightEnemy(table, "21060", "22151", { play: [{ code: "ally", seat: 0 }], staging: [] }, { undefended: true, tweak: dying });
    expect(fought.run.state.cards[fought.made.hero]?.zone).not.toBe("heroes");
    expect(Object.values(fought.run.state.cards).filter((card) => card.exhausted && (card.zone === "heroes" || card.zone === "play")).length).toBe(1);
  });

  it("the Soldier's Shadow adds 1 Attack and, when the attack destroys a character, places a hand card under a Castle side quest", () => {
    const fought = fightEnemy(table, "22149", "22151", { staging: ["22161"], hand: [{ code: "event", seat: 0 }] }, { undefended: true, tweak: dying });
    expect(fought.run.state.cards[fought.made.hero]?.zone).not.toBe("heroes");
    expect(underOf(fought.run.state, "22161").map((id) => fought.run.state.cards[id]?.code)).toEqual(["event"]);
  });

  it("the Soldier's Shadow places nothing when the attack destroys no character", () => {
    const fought = fightEnemy(table, "22149", "f0", { staging: ["22161"], hand: [{ code: "event", seat: 0 }] }, { undefended: true });
    expect(underOf(fought.run.state, "22161").length).toBe(0);
  });
});

describe("Stage 2B of The Final Confrontation (22160:B:2, 22160:B:3): Ulchor's damage cannot exceed the progress on the stage", () => {
  const damaged = (progress: number, amount: number, extra: Layout = {}) => {
    const made = table({ stage: STAGE_2, side: "B", progress, staging: [ULCHOR], ...extra });
    const state = syncConstants(made.state, made.ctx);
    const ulchor = idOf(state, ULCHOR);
    return placeDamage(state, ulchor, amount, made.ctx.cards, [], "framework", ruleCause("test")).cards[ulchor]?.damage;
  };

  it("takes none with no progress and no more than the progress otherwise, the cap read live", () => {
    expect(damaged(0, 5)).toBe(0);
    expect(damaged(4, 3)).toBe(3);
    expect(damaged(4, 9)).toBe(4);
  });

  it("the cap follows the progress when it changes, and holds for an Ulchor engaged with the player", () => {
    const made = table({ stage: STAGE_2, side: "B", progress: 2, engaged: [{ code: ULCHOR, seat: 0 }] });
    const ulchor = idOf(made.state, ULCHOR);
    const first = placeDamage(syncConstants(made.state, made.ctx), ulchor, 9, made.ctx.cards, [], "framework", ruleCause("test"));
    expect(first.cards[ulchor]?.damage).toBe(2);
    const more = syncConstants(updateCard(first, first.questStage ?? "", { progress: 7 }), made.ctx);
    expect(placeDamage(more, ulchor, 9, made.ctx.cards, [], "framework", ruleCause("test")).cards[ulchor]?.damage).toBe(7);
  });
});

describe("The players win only through Thane Ulchor's defeat (22160:B:3)", () => {
  it("a full stage 2B does not win the game and Ulchor's defeat does", () => {
    const made = table({ stage: STAGE_2, side: "B", progress: 12, staging: [ULCHOR] });
    const full = settle(syncConstants({ ...made.state, window: null, mode: "stopped" }, made.ctx), made.ctx, []);
    expect(full.stageCleared).toBeFalsy();
    expect(full.questStage).toBe(idOf(full, STAGE_2));
    const dead = settle(placeDamage(full, idOf(full, ULCHOR), 12, made.ctx.cards, [], "framework", ruleCause("test")), made.ctx, []);
    expect(dead.stageCleared).toBe(true);
  });
});

describe("Stage 1B (22159:B:2, 22159:B:3)", () => {
  const stage1 = (layout: Layout = {}) => table({ stage: STAGE_1, side: "B", staging: [ULCHOR, "22161", "22162"], ...layout });

  it("with 3 progress it cannot be the current quest and the first player is not offered the main quest", () => {
    const full = stage1({ progress: 3 });
    const state = syncConstants({ ...full.state, sideQuests: true }, full.ctx);
    expect(flagged(state, idOf(state, STAGE_1), "cannotBeCurrentQuest")).toBe(true);
    const asked = settle({ ...(askCurrentQuest({ ...state, window: null }, full.ctx, []) ?? state), window: null }, full.ctx, []);
    expect(asked.window?.kind === "choose" ? asked.window.options : []).toEqual([idOf(state, "22161"), idOf(state, "22162")]);
    const some = stage1({ progress: 2 });
    const synced = syncConstants({ ...some.state, sideQuests: true, window: null }, some.ctx);
    const open = settle({ ...(askCurrentQuest(synced, some.ctx, []) ?? synced), window: null }, some.ctx, []);
    expect(open?.window?.kind === "choose" ? open.window.options[0] : "").toBe("main");
  });

  it("a full stage waits for the end of the round with 3 Castle side quests in the victory display and advances then", () => {
    const rounds = (layout: Layout) => {
      const made = stage1({ phase: "Refresh", progress: 3, ...layout });
      const stage = idOf(made.state, STAGE_1);
      const open = syncConstants({ ...made.state, window: null }, made.ctx);
      const state = settle(open, made.ctx, []);
      return state.questStage !== stage;
    };
    expect(rounds({ victory: ["22161", "22162", "22163"] })).toBe(true);
    expect(rounds({ victory: ["22161", "22162"] })).toBe(false);
  });
});

describe("The encounter cards of The Fortress of Nurn", () => {
  it("Determined Defense adds 2 Threat and 2 more for each Castle side quest in the victory display (an amount with times and plus)", () => {
    const base = table({ staging: ["22153"] });
    const none = resolveRecords(base.state, base.ctx, "22156", "whenRevealed");
    const two = table({ staging: ["22153"], victory: ["22161", "22162"] });
    const done = resolveRecords(two.state, two.ctx, "22156", "whenRevealed");
    const threat = (made: typeof base, state: ScenarioState) => stagingThreat(state, made.cards);
    expect(threat(two, done.state) - threat(base, none.state)).toBe(4);
    expect(threat(base, none.state) - threat(base, base.state)).toBe(2);
  });

  it("The Dark Lord's Reach deals 1 damage to each exhausted character and discards an attachment from each one damaged", () => {
    const made = table({ play: [{ code: "ally", seat: 0 }, { code: "ally", seat: 0 }], attached: [{ code: "attachment", to: "ally" }], exhaustedCards: ["ally"] });
    const done = resolveRecords(made.state, made.ctx, "22157", "whenRevealed");
    const allies = Object.values(done.state.cards).filter((card) => card.code === "ally");
    expect(allies.map((card) => card.damage)).toEqual([1, 1]);
    expect(Object.values(done.state.cards).filter((card) => card.code === "attachment" && card.zone === "discard").length).toBe(1);
  });

  it("The Dark Lord's Reach leaves the attachments of a character that took no damage", () => {
    const made = table({ play: [{ code: "ally", seat: 0 }], attached: [{ code: "attachment", to: "ally" }] });
    const done = resolveRecords(made.state, made.ctx, "22157", "whenRevealed");
    expect(Object.values(done.state.cards).filter((card) => card.code === "attachment" && card.zone === "discard").length).toBe(0);
  });

  it("Easterling Mercenary lets the first player choose one more card or no progress this phase", () => {
    const made = table({ staging: ["22153"], deck: ["22154"] });
    const reveal = resolveRecords(made.state, made.ctx, "22150", "whenRevealed", undefined, () => "reveal");
    expect(where(reveal.state, "22154")).toBe("staging");
    const none = resolveRecords(made.state, made.ctx, "22150", "whenRevealed", undefined, () => "noProgress");
    expect(flagged(none.state, "table", "noQuestProgress")).toBe(true);
    expect(where(none.state, "22154")).toBe("encounterDeck");
  });

  it("Guard Tower stops draws and resources of player cards while it is in the staging area, and its Travel exhausts a character", () => {
    const made = table({ staging: ["22154"] });
    const state = syncConstants(made.state, made.ctx);
    expect([flagged(state, "table", "cannotDrawByPlayerCard"), flagged(state, "table", "cannotGainResourcesByPlayerCard")]).toEqual([true, true]);
    const done = resolveRecords(made.state, made.ctx, "22154", "travel", idOf(made.state, "22154"));
    expect(Object.values(done.state.cards).filter((card) => card.exhausted && card.zone === "heroes").length).toBe(1);
  });

  it("Plaza of Nurn's Travel assigns X damage, X read when it resolves", () => {
    const made = table({ staging: ["22155"], victory: ["22161"] });
    const done = resolveRecords(made.state, made.ctx, "22155", "travel", idOf(made.state, "22155"));
    expect(Object.values(done.state.cards).filter((card) => card.zone === "heroes").reduce((sum, card) => sum + card.damage, 0)).toBe(2);
  });

  it("Fortress Walls makes each ally cost 1 more while it is in the staging area", () => {
    const made = table({ staging: ["22153"], hand: [{ code: "ally", seat: 0 }] });
    const state = syncConstants(made.state, made.ctx);
    expect(costIncrease(state, state.seats[0]?.hand[0] ?? "", 0, made.ctx)).toBe(1);
    const away = table({ hand: [{ code: "ally", seat: 0 }] });
    expect(costIncrease(syncConstants(away.state, away.ctx), away.state.seats[0]?.hand[0] ?? "", 0, away.ctx)).toBe(0);
  });
});

describe("Defeated Storm the Castle (22161:B:2) and The Dungeons of Dol Rhugar (22158:A:3)", () => {
  const defeated = (made: ReturnType<typeof table>, code: string): ScenarioState => {
    const state = syncConstants({ ...made.state, window: null }, made.ctx);
    return finish({ state: settle(defeatSideQuest(state, idOf(state, code), made.ctx, []), made.ctx, []), steps: [] }, made.ctx).state;
  };

  it("a defeated Storm the Castle shuffles each player's cards under it into his deck, leaves the Power of Mordor card and draws 1 card", () => {
    const made = table({
      seats: 2,
      staging: [{ code: "22161" }],
      under: [{ code: "21068", to: "22161", up: true }, { code: "event", to: "22161", owner: 0 }, { code: "ally", to: "22161", owner: 1 }, { code: "ally", to: "22161", owner: 1 }],
      deckOf: [{ code: "filler", seat: 0 }, { code: "filler", seat: 1 }],
    });
    const flipped = { ...made, state: updateCard(made.state, idOf(made.state, "22161"), { face: "B" }) };
    const state = defeated(flipped, "22161");
    expect(state.seats[0]?.hand.length).toBe(1);
    expect(state.seats[1]?.hand.length).toBe(1);
    expect(state.seats.map((seat) => seat.deck.length)).toEqual([1, 2]);
    expect(where(state, "21068")).toBe("under");
    expect(state.victory.includes(idOf(state, "22161"))).toBe(true);
  });

  it("a defeated Dungeons has the first player choose a Castle side quest and each player add 1 facedown card under it to his hand", () => {
    const made = table({
      seats: 2,
      staging: ["22158", "22161"],
      under: [{ code: "21068", to: "22161", up: true }, { code: "event", to: "22161", owner: 0 }, { code: "ally", to: "22161", owner: 1 }],
    });
    const probe = syncConstants({ ...made.state, window: null, mode: "stopped" }, made.ctx);
    const after = settle(defeatSideQuest(probe, idOf(probe, "22158"), made.ctx, []), made.ctx, []);
    // A Response is the player's to use (rr.response): the window offers it.
    expect(legalIntents(after, made.ctx)).toContainEqual({ type: "Trigger", cardId: idOf(after, "22158"), effectId: "22158:response:1" });
    const state = finish({ state: settle(send({ state: after, steps: [] }, { type: "Trigger", cardId: idOf(after, "22158"), effectId: "22158:response:1" }, made.ctx).state, made.ctx, []), steps: [] }, made.ctx).state;
    expect(state.seats.map((seat) => seat.hand.map((id) => state.cards[id]?.code))).toEqual([["event"], ["ally"]]);
    expect(where(state, "21068")).toBe("under");
  });
});

describe("the cards under the quest deck (22159:A:1)", () => {
  it("stay under the first stage card when the quest advances, and survive a save and a replay of the state", () => {
    const made = table({ stage: STAGE_1, side: "A", staging: [ULCHOR, ...STORMS], setAside: ["21058"], piles: { powerOfMordorDeck: POWER }, deckOf: cards(60) });
    const set = resolveRecords(made.state, made.ctx, STAGE_1, "setup", idOf(made.state, STAGE_1)).state;
    const stage = idOf(set, STAGE_1);
    const moved = settle({ ...moveCard(set, stage, { zone: "victory" }), window: null, mode: "stopped" }, made.ctx, []);
    expect(cardsUnder(moved, stage).length).toBe(8);
    const replayed = JSON.parse(JSON.stringify(moved)) as ScenarioState;
    expect(cardsUnder(replayed, stage).length).toBe(8);
    expect(cardsUnder(replayed, idOf(replayed, "22161")).length).toBe(9);
  });
});
