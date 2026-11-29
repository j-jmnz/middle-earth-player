// Rules: rr.setup, rr.reveal, rr.forced, rr.cannot, rr.shadow-effects, rr.damage, rr.attacks-outside-the-combat-phase (data/rules/entries.json); ledger lines of The Fortress of Nurn (22148 to 22164).
// The mordor family's verbs of The Fortress of Nurn on a table of that scenario (docs/scenarios/vengeance-of-mordor/the-fortress-of-nurn.md, Readings): the Setup's cards under the quest deck and the side quests, the flip of Storm the Castle, the cap on Thane Ulchor's damage and the reads of the risks the design left open.
import { describe, expect, it } from "vitest";

import { updateCard, type ScenarioState } from "../../core/state.ts";
import { cardsUnder } from "../../core/zones.ts";
import { stagingThreat } from "../../quest/quest.ts";
import { syncConstants } from "../../interpret/constants.ts";
import { finish, idOf, opened, resolveRecords, run, statOf, tableFromLayout, where, type Layout } from "../../../../test/harness/scene-kit.ts";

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
