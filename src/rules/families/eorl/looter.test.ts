import { describe, expect, it } from "vitest";

import { drive, idOf, opened, run, send, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { ruleCause } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import { settle } from "../../engine/machine.ts";
import { pushEffectFrame } from "../../interpret/effect-frames.ts";
import { textBlank } from "../attachments/hold.ts";
import { looterOf, lootPile } from "./looter.ts";

// Rules: alep.looter-x, alep.loot-piles (data/rules/entries.json).
// Looter X on the five enemies of Ambush at Erelas: Sneaky Thief (300052, Looter 0), Pillaging Swordsman (300049, Looter 1), Brigand Ringleader (300047, Looter 3). The player's cards are
// Ingold's player cards from the Children of Eorl box: allies for the hand and the deck.
const EXTRA = ["300001", "300002", "300005", "300009", "300010", "300013", "300014", "300017", "300047", "300049", "300052"];
const SWORDSMAN = "300049";
const THIEF = "300052";
const RINGLEADER = "300047";
const HAND = ["300005", "300009", "300010"];
const DECK = ["300013", "300014", "300017", "300005"];

function table(options: { staging?: string; hand?: readonly string[]; deck?: readonly string[]; threat?: number } = {}) {
  const made = tableFromLayout("ambush-at-erelas", { heroes: [{ code: "300001", seat: 0, resources: 3 }], hand: options.hand ?? HAND, deckOf: options.deck ?? DECK, staging: options.staging ? [{ code: options.staging }] : [], phase: "Encounter" }, { extra: EXTRA });
  return made;
}

const pileCodes = (state: ScenarioState, enemy: string): string[] => lootPile(state, enemy).map((id) => state.cards[id]?.code ?? "?");

describe("Looter X (alep.looter-x, alep.loot-piles)", () => {
  it("places a random card from the hand and the top X cards of the deck in the enemy's loot pile when the enemy engages the player", () => {
    const made = table({ staging: SWORDSMAN });
    const enemy = idOf(made.state, SWORDSMAN);
    const next = send(opened(made), { type: "Engage", enemyId: enemy }, made.ctx).state;
    expect(next.cards[enemy]?.zone).toBe("engaged");
    const pile = lootPile(next, enemy);
    expect(pile).toHaveLength(2);
    // The card from the hand comes first, then the top card of the deck (Looter 1).
    expect(HAND).toContain(next.cards[pile[0] ?? ""]?.code);
    expect(next.cards[pile[1] ?? ""]?.code).toBe(DECK[0]);
    expect(next.seats[0]?.hand).toHaveLength(HAND.length - 1);
    expect(next.seats[0]?.deck).toHaveLength(DECK.length - 1);
  });

  it("keeps the cards of a loot pile faceup, in no player's control and out of play, with the seat they came from", () => {
    const made = table({ staging: SWORDSMAN });
    const enemy = idOf(made.state, SWORDSMAN);
    const next = send(opened(made), { type: "Engage", enemyId: enemy }, made.ctx).state;
    for (const id of lootPile(next, enemy)) {
      expect(next.cards[id]).toMatchObject({ zone: "under", host: enemy, face: "up", controller: null, owner: 0, loot: true });
    }
  });

  it("places only the card from the hand for Looter 0, which is a keyword (a Looter 0 enemy has the keyword; an enemy with none has no loot)", () => {
    const made = table({ staging: THIEF });
    const enemy = idOf(made.state, THIEF);
    const next = send(opened(made), { type: "Engage", enemyId: enemy }, made.ctx).state;
    expect(lootPile(next, enemy)).toHaveLength(1);
    expect(next.seats[0]?.deck).toHaveLength(DECK.length);
  });

  it("places the top three cards of the deck for Looter 3, the hand card first", () => {
    const made = table({ staging: RINGLEADER });
    const enemy = idOf(made.state, RINGLEADER);
    const next = send(opened(made), { type: "Engage", enemyId: enemy }, made.ctx).state;
    const codes = pileCodes(next, enemy);
    expect(codes).toHaveLength(4);
    expect(codes.slice(1)).toEqual(DECK.slice(0, 3));
  });

  it("is done every time the enemy engages a player, even with cards in its loot pile already", () => {
    const made = table({ staging: SWORDSMAN });
    const enemy = idOf(made.state, SWORDSMAN);
    const once = run(made, made.state, { verb: "ResolveLooter" }, { seat: 0, sourceId: enemy });
    expect(lootPile(once, enemy)).toHaveLength(2);
    const twice = run(made, once, { verb: "ResolveLooter" }, { seat: 0, sourceId: enemy });
    expect(lootPile(twice, enemy)).toHaveLength(4);
    // The second placement follows the first in the pile.
    expect(lootPile(twice, enemy).slice(0, 2)).toEqual(lootPile(once, enemy));
  });

  it("places what there is when the hand or the deck holds fewer cards, and an enemy with no cards put in still has a loot pile", () => {
    const short = table({ staging: RINGLEADER, hand: [], deck: ["300013"] });
    const enemy = idOf(short.state, RINGLEADER);
    const next = send(opened(short), { type: "Engage", enemyId: enemy }, short.ctx).state;
    expect(pileCodes(next, enemy)).toEqual(["300013"]);
    const bare = table({ staging: THIEF, hand: [], deck: [] });
    const thief = idOf(bare.state, THIEF);
    const after = send(opened(bare), { type: "Engage", enemyId: thief }, bare.ctx).state;
    expect(lootPile(after, thief)).toEqual([]);
    expect(after.cards[thief]?.zone).toBe("engaged");
  });

  it("is random: the hand card follows the seed, so another seed can pick another card", () => {
    const picks = new Set<string>();
    for (let seed = 1; seed <= 12; seed += 1) {
      const made = table({ staging: THIEF });
      const enemy = idOf(made.state, THIEF);
      const state = run(made, { ...made.state, seed }, { verb: "ResolveLooter" }, { seat: 0, sourceId: enemy });
      picks.add(pileCodes(state, enemy)[0] ?? "");
    }
    expect(picks.size).toBeGreaterThan(1);
  });

  it("does nothing for an enemy without the keyword", () => {
    const made = tableFromLayout("ambush-at-erelas", { heroes: [{ code: "300001", seat: 0 }], hand: HAND, deckOf: DECK, staging: [{ code: "300075" }], phase: "Encounter" }, { extra: [...EXTRA, "300075"] });
    const enemy = idOf(made.state, "300075");
    const next = send(opened(made), { type: "Engage", enemyId: enemy }, made.ctx).state;
    expect(lootPile(next, enemy)).toEqual([]);
    expect(next.seats[0]?.hand).toHaveLength(HAND.length);
  });

  it("is resolved at the engagement check too, not only when the player engages the enemy by choice", () => {
    // The hero's threat is high enough for the engagement check to take the enemy (its engagement cost is below it).
    const made = tableFromLayout("ambush-at-erelas", { heroes: [{ code: "300001", seat: 0, resources: 3 }], hand: HAND, deckOf: DECK, staging: [{ code: SWORDSMAN }], threat: [40, 40], phase: "Encounter" }, { extra: EXTRA });
    const enemy = idOf(made.state, SWORDSMAN);
    const next = drive(made, opened(made), (state) => state.cards[enemy]?.zone === "engaged" || state.round > 1).state;
    expect(next.cards[enemy]?.zone).toBe("engaged");
    expect(lootPile(next, enemy)).toHaveLength(2);
  });

  it("is resolved when the enemy goes on to engage the next player with no engagement event (EngageNextPlayer)", () => {
    const made = tableFromLayout("ambush-at-erelas", { seats: 2, heroes: [{ code: "300001", seat: 0 }, { code: "300002", seat: 1 }], hand: HAND, deckOf: DECK, engaged: [{ code: SWORDSMAN, seat: 0 }], phase: "Encounter" }, { extra: EXTRA });
    const enemy = idOf(made.state, SWORDSMAN);
    const next = run(made, made.state, { verb: "EngageNextPlayer" }, { seat: 0, sourceId: enemy });
    expect(next.cards[enemy]?.controller).toBe(1);
    const pile = lootPile(next, enemy);
    expect(pile).toHaveLength(2);
    // The player it engaged paid, not the one it left.
    expect(pile.every((id) => next.cards[id]?.owner === 1)).toBe(true);
    expect(next.seats[0]?.hand).toHaveLength(HAND.length);
  });

  it("is resolved when the enemy is put into play engaged with the first player by a search (to: engagedFirstPlayer)", () => {
    const made = tableFromLayout("ambush-at-erelas", { heroes: [{ code: "300001", seat: 0 }], hand: HAND, deckOf: DECK, deck: [SWORDSMAN], phase: "Encounter" }, { extra: EXTRA });
    const steps: EngineStep[] = [];
    const framed = pushEffectFrame({ ...made.state, window: null, mode: "stopped" }, { frame: "forced", sourceId: null, actor: 0, peril: false, effectId: "x:1", instructions: [{ verb: "SearchMove", code: SWORDSMAN, to: "engagedFirstPlayer" }], cancel: null, blockCancel: null, cause: ruleCause("rr.setup") }, steps);
    const next = settle(framed, made.ctx, steps);
    const enemy = idOf(next, SWORDSMAN);
    expect(next.cards[enemy]?.zone).toBe("engaged");
    expect(lootPile(next, enemy)).toHaveLength(2);
  });

  it("stops when the enemy lost its keywords or its text box is blank (looterOf)", () => {
    const made = table({ staging: SWORDSMAN });
    const enemy = idOf(made.state, SWORDSMAN);
    expect(looterOf(made.state, enemy, made.ctx)).toBe(1);
    for (const stat of ["losesKeywords", "blankText"] as const) {
      const lost = { ...made.state, modifiers: [...made.state.modifiers, { instanceId: enemy, sourceId: enemy, stat, amount: 1, until: "whileSourceInPlay" as const }] };
      expect(looterOf(lost, enemy, made.ctx)).toBeNull();
      const next = send(opened({ ...made, state: lost }), { type: "Engage", enemyId: enemy }, made.ctx).state;
      expect(next.cards[enemy]?.zone).toBe("engaged");
      expect(lootPile(next, enemy)).toEqual([]);
      expect(next.seats[0]?.hand).toHaveLength(HAND.length);
    }
  });

  it("makes the cards of a loot pile blank (alep.loot-piles), and no other card under an enemy", () => {
    const made = table({ staging: SWORDSMAN });
    const enemy = idOf(made.state, SWORDSMAN);
    const hand = idOf(made.state, HAND[0] ?? "");
    expect(textBlank(made.state, hand, made.ctx.cards)).toBe(false);
    const next = send(opened(made), { type: "Engage", enemyId: enemy }, made.ctx).state;
    for (const id of lootPile(next, enemy)) expect(textBlank(next, id, made.ctx.cards)).toBe(true);
    expect(textBlank(next, enemy, made.ctx.cards)).toBe(false);
  });
});
