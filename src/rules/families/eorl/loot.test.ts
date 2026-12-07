import { describe, expect, it } from "vitest";

import { idOf, idsOf, opened, send, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import type { Instruction } from "../../../catalog/boundary.ts";
import { ruleCause } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import { settle } from "../../engine/machine.ts";
import { pushEffectFrame } from "../../interpret/effect-frames.ts";
import { pickCandidates } from "../../interpret/pick.ts";
import { resolveAmount } from "../../interpret/amounts.ts";
import { moveCard } from "../../core/zones.ts";
import { topFrame } from "../../windows/windows.ts";
import { intoPile } from "./loot.ts";
import { lootPile } from "./looter.ts";

// Rules: alep.loot-piles, alep.errata.lootpiles, rr.travel (data/rules/entries.json).
// The loot pile verbs, amount and pick filter of Ambush at Erelas, on Ingold's player cards of the Children of Eorl box: allies (300005 Deeping Bowman cost 2 Leadership, 300010 Morwen cost 4 Lore, 300013 Squire cost 1 Spirit, 300017 Rammas Sentry cost 2 Tactics),
// the Light-footed Steed attachment (300016, cost 1 Spirit) and the events 300006 (cost 1) and 300018 (cost 0).
const EXTRA = ["300001", "300002", "300005", "300006", "300009", "300010", "300013", "300014", "300016", "300017", "300018", "300047", "300049", "300050", "300052", "300048"];
const SWORDSMAN = "300049";
const SLAVER = "300050";
const GOODS = "300048";
const DECK = ["300013", "300014", "300017", "300005"];

function table(layout: Record<string, unknown> = {}) {
  return tableFromLayout("ambush-at-erelas", { seats: 2, heroes: [{ code: "300001", seat: 0 }, { code: "300002", seat: 1 }], hand: ["300005", "300009"], deckOf: DECK, phase: "Encounter", ...layout } as never, { extra: EXTRA });
}

const codes = (state: ScenarioState, holder: string): string[] => lootPile(state, holder).map((id) => state.cards[id]?.code ?? "?");

// Runs the instructions in an effect frame of the seat, with the cards picked and the event's subject, and settles.
function frame(made: { state: ScenarioState; ctx: Parameters<typeof settle>[1] }, instructions: readonly Instruction[], options: { seat?: number; source: string; picked?: readonly string[]; subject?: string }): ScenarioState {
  const steps: EngineStep[] = [];
  const pushed = pushEffectFrame({ ...made.state, window: null, mode: "stopped" }, { frame: "forced", sourceId: options.source, actor: options.seat ?? 0, peril: false, effectId: "t:1", instructions, cancel: null, blockCancel: null, cause: ruleCause("alep.loot-piles"), ...(options.picked ? { picked: options.picked } : {}), ...(options.subject ? { subject: options.subject } : {}) }, steps);
  return settle(pushed, made.ctx, steps);
}

describe("AddToLootPile (alep.loot-piles)", () => {
  it("puts the top cards of the actor's deck under the source, faceup, in no one's control, owned by the actor's seat", () => {
    const made = table({ engaged: [{ code: SWORDSMAN, seat: 1 }] });
    const enemy = idOf(made.state, SWORDSMAN);
    const next = frame(made, [{ verb: "AddToLootPile", from: "deckTop", amount: 2 }], { source: enemy, seat: 0 });
    expect(codes(next, enemy)).toEqual(["300013", "300014"]);
    expect(next.cards[lootPile(next, enemy)[0] ?? ""]).toMatchObject({ zone: "under", host: enemy, face: "up", controller: null, owner: 0, loot: true });
    expect(next.seats[0]?.deck).toHaveLength(DECK.length - 2);
  });

  it("puts what a short deck holds, and nothing from an empty one", () => {
    const made = table({ engaged: [{ code: SWORDSMAN, seat: 0 }], deckOf: ["300013"] });
    const enemy = idOf(made.state, SWORDSMAN);
    expect(codes(frame(made, [{ verb: "AddToLootPile", from: "deckTop", amount: 2 }], { source: enemy }), enemy)).toEqual(["300013"]);
    const empty = table({ engaged: [{ code: SWORDSMAN, seat: 0 }], deckOf: [] });
    const bare = idOf(empty.state, SWORDSMAN);
    expect(lootPile(frame(empty, [{ verb: "AddToLootPile", from: "deckTop", amount: 2 }], { source: bare }), bare)).toEqual([]);
  });

  it("takes the pile of the card `to` names, not the source's", () => {
    const made = table({ engaged: [{ code: SWORDSMAN, seat: 0 }], staging: [{ code: SLAVER }] });
    const slaver = idOf(made.state, SLAVER);
    const next = frame(made, [{ verb: "AddToLootPile", from: "deckTop", to: "attacker" }], { source: slaver, seat: 0 });
    // No attack is in progress: the card is nowhere, so nothing is put.
    expect(lootPile(next, slaver)).toEqual([]);
  });

  it("takes an ally in play from the event's subject: it leaves play, its attachments are discarded, and it keeps its owner", () => {
    const made = table({ engaged: [{ code: SLAVER, seat: 0 }], hand: [], deckOf: ["300013"], play: [{ code: "300005", seat: 1 }], attached: [{ code: "300016", to: "300005" }] });
    const slaver = idOf(made.state, SLAVER);
    const ally = idOf(made.state, "300005");
    const owned = { ...made.state, cards: { ...made.state.cards, [ally]: { ...made.state.cards[ally]!, owner: 1 } } };
    const next = frame({ ...made, state: owned }, [{ verb: "AddToLootPile", from: "subject" }], { source: slaver, subject: ally });
    expect(codes(next, slaver)).toEqual(["300005"]);
    expect(next.cards[ally]).toMatchObject({ zone: "under", owner: 1, loot: true, controller: null });
    const steed = idOf(next, "300016");
    expect(next.cards[steed]?.zone).toBe("discard");
  });

  it("takes a destroyed ally from its owner's discard pile", () => {
    const made = table({ engaged: [{ code: SLAVER, seat: 0 }], play: [{ code: "300005", seat: 1 }] });
    const slaver = idOf(made.state, SLAVER);
    const ally = idOf(made.state, "300005");
    const dead = moveCard(made.state, ally, { zone: "discard", seat: 1 });
    expect(dead.cards[ally]?.zone).toBe("discard");
    const next = frame({ ...made, state: dead }, [{ verb: "AddToLootPile", from: "subject" }], { source: slaver, subject: ally });
    expect(codes(next, slaver)).toEqual(["300005"]);
    expect(next.seats[1]?.discard).not.toContain(ally);
  });

  it("takes the picked Item attachment in play, which leaves play for the pile (Looted Weapons)", () => {
    const made = table({ engaged: [{ code: SWORDSMAN, seat: 0 }], attached: [{ code: "300016", to: "300001" }] });
    const enemy = idOf(made.state, SWORDSMAN);
    const item = idOf(made.state, "300016");
    const next = frame(made, [{ verb: "AddToLootPile", from: "picked", to: "self" }], { source: enemy, picked: [item] });
    expect(codes(next, enemy)).toEqual(["300016"]);
    expect(next.cards[item]?.zone).toBe("under");
    expect(next.cards[idOf(next, "300001")]?.attachments).not.toContain(item);
  });
});

describe("MoveLoot (alep.loot-piles)", () => {
  function piled() {
    const made = table({ engaged: [{ code: SWORDSMAN, seat: 0 }] });
    const enemy = idOf(made.state, SWORDSMAN);
    const first = frame(made, [{ verb: "AddToLootPile", from: "deckTop", amount: 2 }], { source: enemy, seat: 0 });
    // A card of the second player's too: the pile holds cards of two owners.
    const second = idOf(first, "300009");
    const state = intoPile({ ...first, cards: { ...first.cards, [second]: { ...first.cards[second]!, owner: 1 } } }, second, enemy, made.ctx, []);
    return { made: { ...made, state }, enemy, state };
  }

  it("sends the picked pile card to its owner's hand, not to the player the holder engaged", () => {
    const { made, enemy, state } = piled();
    const owned = lootPile(state, enemy).find((id) => state.cards[id]?.owner === 1) ?? "";
    // The seat that played the card is the second player: the hand that gets it is theirs.
    const next = frame({ ...made, state }, [{ verb: "MoveLoot", to: "hand", which: "picked" }], { source: enemy, picked: [owned], seat: 0 });
    expect(next.cards[owned]).toMatchObject({ zone: "hand", controller: 1 });
    expect(next.cards[owned]?.loot).toBeUndefined();
    expect(next.seats[1]?.hand).toContain(owned);
    expect(lootPile(next, enemy)).toHaveLength(lootPile(state, enemy).length - 1);
  });

  it("discards the picked pile card to its owner's discard pile", () => {
    const { made, enemy, state } = piled();
    const first = lootPile(state, enemy)[0] ?? "";
    const next = frame({ ...made, state }, [{ verb: "MoveLoot", to: "discard", which: "picked" }], { source: enemy, picked: [first] });
    expect(next.seats[0]?.discard).toContain(first);
    expect(next.cards[first]?.zone).toBe("discard");
  });

  it("discards the whole pile of the card `of` names to the owners' discard piles", () => {
    const { made, enemy, state } = piled();
    const ids = lootPile(state, enemy);
    const next = frame({ ...made, state }, [{ verb: "MoveLoot", to: "discard", which: "pile", of: "subject" }], { source: enemy, subject: enemy });
    expect(lootPile(next, enemy)).toEqual([]);
    for (const id of ids) expect(next.seats[next.cards[id]?.owner ?? 0]?.discard).toContain(id);
  });

  it("does nothing for a card that is not in a pile", () => {
    const made = table({ engaged: [{ code: SWORDSMAN, seat: 0 }] });
    const enemy = idOf(made.state, SWORDSMAN);
    const hand = idOf(made.state, "300005");
    const next = frame(made, [{ verb: "MoveLoot", to: "discard", which: "picked" }], { source: enemy, picked: [hand] });
    expect(next.cards[hand]?.zone).toBe("hand");
  });
});

describe("the order of a pile (alep.loot-piles)", () => {
  it("gives a card added after another left the pile a place of its own, after the cards held", () => {
    const made = table({ engaged: [{ code: SWORDSMAN, seat: 0 }], deckOf: ["300013", "300014", "300017", "300005"] });
    const enemy = idOf(made.state, SWORDSMAN);
    const three = frame(made, [{ verb: "AddToLootPile", from: "deckTop", amount: 3 }], { source: enemy, seat: 0 });
    const [first, , last] = lootPile(three, enemy);
    const gone = frame({ ...made, state: three }, [{ verb: "MoveLoot", to: "discard", which: "picked" }], { source: enemy, picked: [first ?? ""] });
    const more = frame({ ...made, state: gone }, [{ verb: "AddToLootPile", from: "deckTop" }], { source: enemy, seat: 0 });
    const places = lootPile(more, enemy).map((id) => more.cards[id]?.stackedAt);
    expect(new Set(places).size).toBe(places.length);
    expect(lootPile(more, enemy)).toHaveLength(3);
    expect(lootPile(more, enemy).at(-1)).not.toBe(last);
    expect(lootPile(more, enemy).slice(0, 2)).toEqual(lootPile(gone, enemy));
  });
});

describe("PlayFromLoot (alep.loot-piles)", () => {
  // The card lies in Plundered Goods' pile, owned by `owner` (the seat that put it there).
  function piledCard(code: string, owner = 0) {
    const made = table({ staging: [{ code: GOODS }], hand: [code], heroResources: 3 });
    const goods = idOf(made.state, GOODS);
    const card = idOf(made.state, code);
    const piled = intoPile(made.state, card, goods, made.ctx, []);
    const state = { ...piled, cards: { ...piled.cards, [card]: { ...piled.cards[card]!, owner } } };
    return { made: { ...made, state }, goods, card, state };
  }

  function asking(code: string, owner = 0) {
    const { made, goods, card, state } = piledCard(code, owner);
    const asked = frame({ ...made, state }, [{ verb: "PlayFromLoot" }], { source: goods, picked: [card], seat: 1 - owner });
    return { made, card, asked };
  }

  it("lets the owner discard the card", () => {
    const { made, card, asked } = asking("300018");
    expect(asked.window?.kind).toBe("choose");
    expect(asked.window && "seat" in asked.window ? asked.window.seat : -1).toBe(0);
    const done = send(opened({ ...made, state: asked }), { type: "Choose", optionId: "discard" }, made.ctx).state;
    expect(done.cards[card]?.zone).toBe("discard");
    expect(done.cards[card]?.loot).toBeUndefined();
  });

  it("lets the owner play the card for no cost: it is in play under its owner, whichever seat that is", () => {
    for (const owner of [0, 1]) {
      const { made, card, asked } = asking("300013", owner);
      expect(asked.window && "seat" in asked.window ? asked.window.seat : -1).toBe(owner);
      let state = send(opened({ ...made, state: asked }), { type: "Choose", optionId: "play" }, made.ctx).state;
      // One legal card to play is taken at once; if the window still asks, the owner picks it.
      if (state.window?.kind === "choose") state = send(opened({ ...made, state }), { type: "Choose", optionId: card }, made.ctx).state;
      expect(state.cards[card]).toMatchObject({ zone: "play", controller: owner });
      expect(state.cards[card]?.loot).toBeUndefined();
    }
  });

  it("leaves a card that cannot be played in the discard pile", () => {
    const { made, card, asked } = asking("300006");
    const chosen = send(opened({ ...made, state: asked }), { type: "Choose", optionId: "play" }, made.ctx).state;
    expect(chosen.cards[card]?.zone).toBe("discard");
    expect(chosen.cards[card]?.loot).toBeUndefined();
  });

  it("asks under the effect that asked, with the picked card remembered for the branch words", () => {
    const { asked, card } = asking("300013");
    const data = topFrame(asked)?.data;
    expect(data?.kind === "effect" ? data.effectId : "").toBe("t:1");
    expect(data?.kind === "effect" ? data.picked : []).toContain(card);
  });
});

describe("the loot amount and the lootPile pick (alep.loot-piles)", () => {
  function pile(codesIn: readonly string[], layout: Record<string, unknown> = {}) {
    const made = table({ engaged: [{ code: SWORDSMAN, seat: 0 }], hand: codesIn, ...layout });
    const enemy = idOf(made.state, SWORDSMAN);
    let state = made.state;
    for (const code of codesIn) state = intoPile(state, idOf(state, code), enemy, made.ctx, []);
    return { made: { ...made, state }, enemy, state };
  }
  const read = (made: { ctx: Parameters<typeof settle>[1] }, state: ScenarioState, enemy: string, loot: Record<string, unknown>): number => resolveAmount(state, { loot } as never, { actor: 0, sourceId: enemy }, made.ctx);

  it("counts the cards, only the allies or only the attachments", () => {
    const { made, enemy, state } = pile(["300005", "300016", "300010"]);
    expect(read(made, state, enemy, { of: "self", measure: "count" })).toBe(3);
    expect(read(made, state, enemy, { of: "self", measure: "count", type: "ally" })).toBe(2);
    expect(read(made, state, enemy, { of: "self", measure: "count", type: "attachment" })).toBe(1);
  });

  it("reads the highest printed cost, and 0 for an empty pile", () => {
    const { made, enemy, state } = pile(["300005", "300010", "300013"]);
    expect(read(made, state, enemy, { of: "self", measure: "highestCost" })).toBe(4);
    const bare = table({ engaged: [{ code: SWORDSMAN, seat: 0 }] });
    expect(read(bare, bare.state, idOf(bare.state, SWORDSMAN), { of: "self", measure: "highestCost" })).toBe(0);
  });

  it("counts the different printed costs, the spheres (Neutral is one) and the card types", () => {
    const { made, enemy, state } = pile(["300005", "300017", "300010", "300016", "300006"]);
    // Costs 2, 2, 4, 1, 1: three values. Spheres leadership, tactics, lore, spirit, leadership: four. Types ally, ally, ally, attachment, event: three.
    expect(read(made, state, enemy, { of: "self", measure: "distinctCosts" })).toBe(3);
    expect(read(made, state, enemy, { of: "self", measure: "distinctSpheres" })).toBe(4);
    expect(read(made, state, enemy, { of: "self", measure: "distinctTypes" })).toBe(3);
  });

  it("reads 0 outside the staging area when asked to stay in it (Plundered Goods)", () => {
    const made = table({ staging: [{ code: GOODS }], hand: ["300005"] });
    const goods = idOf(made.state, GOODS);
    const state = intoPile(made.state, idOf(made.state, "300005"), goods, made.ctx, []);
    expect(read(made, state, goods, { of: "self", measure: "count", staging: true })).toBe(1);
    const away = { ...state, cards: { ...state.cards, [goods]: { ...state.cards[goods]!, zone: "encounterDiscard" as const } } };
    expect(read(made, away, goods, { of: "self", measure: "count", staging: true })).toBe(0);
  });

  it("offers the cards of every pile to a pick with lootPile any, the cards of one pile with self, and no card in play", () => {
    const { made, enemy, state } = pile(["300005", "300016"]);
    const all = pickCandidates(state, { type: "card", control: "any", lootPile: "any" }, 0, [], enemy, made.ctx);
    expect(all.map((id) => state.cards[id]?.code).sort()).toEqual(["300005", "300016"]);
    expect(pickCandidates(state, { type: "card", cardType: "attachment", control: "any", lootPile: "self" }, 0, [], enemy, made.ctx).map((id) => state.cards[id]?.code)).toEqual(["300016"]);
    const other = idOf(state, SWORDSMAN);
    expect(pickCandidates({ ...state, cards: { ...state.cards } }, { type: "card", control: "any", lootPile: "host" }, 0, [], other, made.ctx)).toEqual([]);
    expect(idsOf(state, "300001")).toHaveLength(1);
  });
});

describe("a pile whose holder left play (alep.loot-piles)", () => {
  it("keeps the pile while an event the leaving queued is heard, then discards what remains to the owners", () => {
    const made = table({ engaged: [{ code: SWORDSMAN, seat: 0 }], hand: ["300005"] });
    const enemy = idOf(made.state, SWORDSMAN);
    const card = idOf(made.state, "300005");
    const state = intoPile(made.state, card, enemy, made.ctx, []);
    const gone = moveCard(state, enemy, { zone: "encounterDiscard" });
    const waiting = settle({ ...gone, pendingEvents: [{ trigger: "leftPlay", seat: null, cardId: enemy }], window: null, mode: "stopped" }, made.ctx, []);
    // The event is heard by no card, so it drains; the pile is discarded once nothing waits.
    expect(waiting.cards[card]?.zone).toBe("discard");
    expect(waiting.seats[0]?.discard).toContain(card);
  });

  it("keeps the pile of an enemy returned to the staging area, which has not left play", () => {
    const made = table({ engaged: [{ code: SWORDSMAN, seat: 0 }], hand: ["300005"] });
    const enemy = idOf(made.state, SWORDSMAN);
    const card = idOf(made.state, "300005");
    const state = intoPile(made.state, card, enemy, made.ctx, []);
    const back = frame({ ...made, state }, [{ verb: "ReturnToStaging", target: { kind: "self" } }], { source: enemy });
    expect(back.cards[enemy]?.zone).toBe("staging");
    expect(lootPile(back, enemy)).toEqual([card]);
  });
});
