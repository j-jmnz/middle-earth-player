// Rules: rr.cost, rr.step-2-2, rr.initiating-abilities-playing-cards (data/rules/entries.json). The table lights only the cards the player can play and pay for now;
// a card the engine offers that its cost or its host stops stays dark, is no answer to a tap, and its preview says why (issue #748).
import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { RECORDS as DECK } from "../../../effects/authored/families/deck.ts";
import { RECORDS as TDR } from "../../../effects/authored/pool/TDR.ts";
import { updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import { card, put, table } from "../../../rules/families/costs/fixture.ts";
import { legalIntents, type ReduceContext } from "../../../rules/engine/reduce.ts";
import { highlightKeys, highlightOf } from "../../canvas/highlight-of.ts";
import { usableIds } from "../../phases/stops.ts";
import { zoneFactsOf } from "../../store/zone-facts.ts";
import { cardSpeech } from "../../words/card-speech.ts";
import { slotNumbers } from "../../cards/card-effects.ts";

import { windowSheet } from "../bar-sheets.ts";
import { tap, tappable } from "../table-choice.ts";
import { discardPlays } from "./hand-plays.ts";
import { whyNotPlayable } from "./why.ts";

const names = { card: (id: string) => id, line: () => null };
const action = (code: string, condition: unknown, more: object = {}) => ({ id: `${code}:action:1`, cardCode: code, timing: "action", lines: [], condition, instructions: [{ verb: "DrawCards", player: "you", amount: 1 }], ...more }) as unknown as Effect;
const only = (code: string, condition: unknown) => ({ id: `${code}:constant:1`, cardCode: code, timing: "constant", instructions: [{ verb: "PlayOnlyIf", condition }] }) as unknown as Effect;

const sheetOf = (state: ScenarioState, ctx: ReduceContext) => windowSheet(state, ctx, legalIntents(state, ctx), names);
const keysOf = (state: ScenarioState, ctx: ReduceContext) => {
  const sheet = sheetOf(state, ctx);
  return highlightKeys({ game: state, seat: 0, sheet, choice: { key: sheet.key, ids: [], shares: [] }, panel: false });
};

describe("a hand card glows only when it can be played and paid for", () => {
  const CARDS = [card("cheap", "ally", "tactics", 1), card("dear", "ally", "tactics", 3)];
  const hand = (resources: number) => {
    const { state, ids, ctx } = table([], CARDS, [["tac", "lead"]], resources);
    const cheap = put(state, "cheap", "hand");
    const dear = put(cheap.state, "dear", "hand");
    return { state: dear.state, ctx, cheap: cheap.id, dear: dear.id, tac: ids[0]?.[0] ?? "" };
  };

  it("lights the card the pools can pay for, and veils the one that costs too much", () => {
    // Tactics has 2: the 3-cost ally is out of reach, the Leadership hero's 2 do not count.
    const { state, ctx, cheap, dear } = hand(2);
    const sheet = sheetOf(state, ctx);
    expect(sheet.plays).toEqual([cheap]);
    expect(sheet.unpaid).toEqual([dear]);
    const keys = keysOf(state, ctx);
    expect(keys.glow).toBe(cheap);
    expect(keys.muted).toBe(dear);
    expect(whyNotPlayable(state, ctx, dear, names.card)).toBe("It costs 3. Your Tactics heroes have 2 resources.");
  });

  it("lights it once the pool holds the cost", () => {
    const { state, ctx, cheap, dear, tac } = hand(2);
    const paid = updateCard(state, tac, { resources: 3 });
    expect(sheetOf(paid, ctx).plays).toEqual([cheap, dear]);
    expect(keysOf(paid, ctx).muted).toBe("");
  });

  it("a tap on it answers nothing, so the table opens its preview", () => {
    const { state, ctx, dear } = hand(2);
    const sheet = sheetOf(state, ctx);
    expect(tappable(sheet).has(dear)).toBe(false);
    expect(tap(sheet, null, dear, { game: state, ctx, legal: legalIntents(state, ctx), names }).kind).toBe("none");
  });

  it("says nothing can be played when every card costs too much, and names no glow", () => {
    const { state, ctx } = hand(0);
    const sheet = sheetOf(state, ctx);
    expect(sheet.plays).toEqual([]);
    expect(sheet.note).toBe("Nothing in your hand can be played now.");
    expect(sheet.howTo).toBeNull();
  });

  it("says what glows is used, not played, when only an Action is left", () => {
    const { state, ctx } = table([action("lead", undefined)], CARDS, [["lead"]], 0);
    const dear = put(state, "cheap", "hand");
    const sheet = sheetOf(dear.state, ctx);
    expect(sheet.plays).toEqual([]);
    expect(sheet.triggers).toHaveLength(1);
    expect(sheet.note).toBe("Nothing in your hand can be played now. Tap a glowing card to use it.");
    expect(sheet.howTo).toBe("Tap a glowing card to use it.");
    expect(sheet.readerNote).toBe("Nothing in your hand can be played now. Cards that say 'can use' can be used now.");
  });

  it("is heard as not playable outside planning too, where no card is veiled", () => {
    const { state, ctx } = table([action("dearevent", undefined)], [card("dearevent", "event", "tactics", 3)], [["tac"]], 1);
    const event = put({ ...state, phase: "Combat", mode: "combatActions" }, "dearevent", "hand");
    const sheet = sheetOf(event.state, ctx);
    expect(sheet.unpaid).toEqual([event.id]);
    expect(keysOf(event.state, ctx).muted).toBe("");
    const said = cardSpeech(event.state, 0, event.id, { nameOf: names.card, inactive: () => false, facts: zoneFactsOf(ctx.cards), info: (at, seat, id) => slotNumbers(at, ctx, id, seat), highlight: highlightOf(keysOf(event.state, ctx)), cards: ctx.cards, sheet, peeking: false });
    expect(said.hint).toBe("Cannot be played now, double tap to hear why");
  });

  it("still counts for the pauses, since an Action may bring the resource first", () => {
    const { state, ctx, cheap, dear } = hand(2);
    expect(usableIds(sheetOf(state, ctx)).sort()).toEqual([cheap, dear].sort());
  });
});

describe("an attachment no card can take", () => {
  it("does not glow, and its preview says so", () => {
    const attaches = { id: "ringmail:constant:1", cardCode: "ringmail", timing: "constant", lines: [], instructions: [{ verb: "AttachesTo", host: { kind: "ally" }, hosts: [{ type: "ally", control: "any" }] }] } as unknown as Effect;
    const { state, ctx } = table([attaches], [card("ringmail", "attachment", "tactics", 1), card("squire", "ally", "tactics", 1)], [["tac"]]);
    const mail = put(state, "ringmail", "hand");
    expect(sheetOf(mail.state, ctx).unpaid).toEqual([mail.id]);
    expect(keysOf(mail.state, ctx).glow).toBe("");
    expect(whyNotPlayable(mail.state, ctx, mail.id, names.card)).toBe("No card can take it now.");
    // An ally in play can take it.
    expect(sheetOf(put(mail.state, "squire", "play").state, ctx).plays).toEqual([mail.id]);
  });
});

describe("a discard pile with a card that costs too much", () => {
  it("does not glow, and the card's preview says the cost", () => {
    const { state, ctx } = table([...DECK, ...TDR], [card("10145", "event", "spirit", 1), card("filler", "ally", "neutral", 1)], [["spirit"]], 0);
    const light = put(state, "10145", "discard");
    const deck = put(light.state, "filler", "deck");
    const sheet = sheetOf(deck.state, ctx);
    expect(sheet.unpaid).toEqual([light.id]);
    expect(discardPlays(deck.state, 0, sheet)).toEqual([]);
    expect(sheet.note).not.toContain("discard pile");
    expect(whyNotPlayable(deck.state, ctx, light.id, names.card)).toBe("It costs 1. Your Spirit heroes have 0 resources.");
    // Any other card of the pile has no reason to give.
    const filler = put(deck.state, "filler", "discard");
    expect(whyNotPlayable(filler.state, ctx, filler.id, names.card)).toBeNull();
  });
});

describe("why an event's condition refuses it", () => {
  const why = (effects: readonly Effect[], edit: (state: ScenarioState) => ScenarioState = (state) => state) => {
    const { state, ctx } = table(effects, [card("event", "event", "tactics", 0)], [["tac", "tac2"]]);
    const held = put(state, "event", "hand");
    return whyNotPlayable(edit(held.state), ctx, held.id, names.card);
  };
  const ready = (type: string, min: number, more: object = {}) => ({ kind: "count", pick: { type, control: "you", state: "ready", ...more }, min });

  it("names the phase it is played in (Feint, 01034:A:1)", () => {
    expect(why([action("event", { kind: "phase", is: "Combat" })])).toBe("It's played in the combat phase.");
  });

  it("names the phase before what else it needs (Peace, and Thought, 04135:A:1), and before a play restriction (Elevenses, 12036:A:1)", () => {
    const tired = (state: ScenarioState) => Object.values(state.cards).reduce((game, item) => (item.zone === "heroes" ? updateCard(game, item.id, { exhausted: true }) : game), state);
    const peace = action("event", { kind: "all", conditions: [{ kind: "phase", is: "Refresh" }, ready("hero", 2)] });
    expect(why([peace], tired)).toBe("It's played in the refresh phase.");
    expect(why([peace], (state) => ({ ...tired(state), phase: "Refresh" }))).toBe("You need 2 ready heroes.");
    expect(why([only("event", { kind: "step", is: "afterStaging" }), action("event", { kind: "phase", is: "Quest" })])).toBe("It's played in the quest phase.");
  });

  it("names the characters it needs (A Very Good Tale, 131014:A:1; Entmoot, 143011:A:1)", () => {
    expect(why([action("event", ready("ally", 2))])).toBe("You need 2 ready allies.");
    expect(why([action("event", { kind: "canPick", pick: { type: "ally", control: "you", trait: "Silvan" } })])).toBe("You need a Silvan ally.");
    expect(why([only("event", { kind: "count", pick: { type: "character", control: "you", trait: "Ent" }, min: 1 }), action("event", undefined)])).toBe("You need an Ent character.");
  });

  it("keeps the general words where a short sentence would say less than the card asks", () => {
    expect(why([action("event", { kind: "canPick", pick: { type: "character", control: "you", keyword: "ranged", state: "ready" } })])).toBe("Its condition isn't met right now.");
    // Two Actions of different phases have no one phase to name.
    expect(why([action("event", { kind: "phase", is: "Combat" }), action("event", { kind: "phase", is: "Quest" }, { id: "event:action:2" })])).toBe("Its condition isn't met right now.");
    expect(why([only("event", { kind: "hasEngaged" }), action("event", undefined)])).toBe("Its condition isn't met right now.");
  });

  it("says when a side quest is played", () => {
    const { state, ctx } = table([], [card("side", "player-side-quest", "tactics", 0)], [["tac"]]);
    const side = put(state, "side", "hand");
    expect(whyNotPlayable({ ...side.state, phase: "Quest", mode: "staging" }, ctx, side.id, names.card)).toBe("Side quests are played in the planning phase.");
  });
});
