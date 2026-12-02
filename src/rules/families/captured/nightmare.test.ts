// Rules: mec108.captured-deck, mec108.captured-cards, mec108.capture-x, rr.search, rr.then (data/rules/entries.json); ledger lines 904101:A:2, 904101:A:3, 904102:A:1, 904103:A:2, 904107:A:2, 904108:A:2, 904108:A:3, 904109:A:1, 904109:A:2.
// The verbs the Escape from Mount Gram Nightmare deck adds, on tables built from data/ by the layout kit.
import { describe, expect, it } from "vitest";

import { holds } from "../../interpret/conditions.ts";
import { runInstruction } from "../../interpret/interpret.ts";
import { updateCard, type ScenarioState } from "../../core/state.ts";
import { spawn } from "../../core/zones.ts";
import { idOf, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { capturedDeck, capturedUnder, setCapturedDeck } from "./pile.ts";

const table = (layout: Parameters<typeof tableFromLayout>[1] = {}) => tableFromLayout("escape-from-mount-gram", layout);
const focus = (seat: number, sourceId: string | null = null) => ({ seat, sourceId });
const SCOPE = { actor: 0, sourceId: null, returned: 0 };

// A captured hero (a stand-in) owned by seat 0, first in its captured deck.
function withCapturedHero(state: ScenarioState): { state: ScenarioState; hero: string } {
  const made = spawn(state, "dh3", { zone: "captured", hostId: null, seat: 0 }, "down");
  const hero = made.id;
  return { state: setCapturedDeck(updateCard(made.state, hero, { heroSlot: 2 }), 0, [hero]), hero };
}

describe("Escape from Mount Gram Nightmare", () => {
  it("904101:A:3 a hero in a captured deck, or underneath a card, counts as captured; a hero in play or in the discard pile does not", () => {
    const t = table();
    expect(holds(t.state, { kind: "captured", is: "heroCaptured" }, SCOPE, t.ctx)).toBe(false);
    const { state } = withCapturedHero(t.state);
    expect(holds(state, { kind: "captured", is: "heroCaptured" }, SCOPE, t.ctx)).toBe(true);
  });

  it("904102:A:1 takes every hero of each captured deck under the source and keeps the other cards in the deck", () => {
    const t = table({ staging: ["f3"] });
    const jailor = idOf(t.state, "f3");
    const { state, hero } = withCapturedHero(t.state);
    const other = spawn(state, "ally", { zone: "captured", hostId: null, seat: 0 }, "down");
    const deck = setCapturedDeck(other.state, 0, [hero, other.id]);
    const run = runInstruction(deck, { verb: "CaptureHeroesFromDeck" }, focus(0, jailor), t.ctx, []);
    expect(capturedUnder(run, jailor)).toEqual([hero]);
    expect(capturedDeck(run, 0)).toEqual([other.id]);
  });

  it("904103:A:2 rescues a random card from under the source and raises each player's threat by its printed cost; with none under it nothing happens", () => {
    const t = table({ staging: ["f3"], threat: [30, 30] });
    const guard = idOf(t.state, "f3");
    const empty = runInstruction(t.state, { verb: "RescueRandomUnder", raiseByCost: true }, focus(0, guard), t.ctx, []);
    expect(empty.seats[0].threat).toBe(30);
    expect(empty.pendingEvents ?? []).toHaveLength(0);
    const held = spawn(t.state, "10179", { zone: "captured", hostId: guard, seat: 0 }, "down");
    const run = runInstruction(held.state, { verb: "RescueRandomUnder", raiseByCost: true }, focus(0, guard), t.ctx, []);
    expect(run.cards[held.id]?.zone).toBe("hand");
    expect(run.seats[0].threat).toBe(32);
    expect(run.pendingEvents?.some((event) => event.trigger === "capturedRescued")).toBe(true);
  });

  it("904107:A:2 captures 3 random cards of the hand under the attacking enemy, fewer when short, and announces a card effect's capture", () => {
    const t = table({ engaged: ["f3"], hand: ["ally", "ally"] });
    const enemy = idOf(t.state, "f3");
    const attacked = { ...t.state, pendingAttack: { enemyId: enemy, seat: 0 } };
    const run = runInstruction(attacked, { verb: "CaptureFromHand", amount: 3, under: "attacker" }, focus(0, enemy), t.ctx, []);
    expect(capturedUnder(run, enemy)).toHaveLength(2);
    expect(run.seats[0].hand).toHaveLength(0);
    expect(run.pendingEvents?.filter((event) => event.trigger === "cardCaptured")).toHaveLength(1);
  });

  it("904108:A:2 a capture under the source itself is not announced, so the Vault does not answer its own capture", () => {
    const t = table({ staging: ["f3"], hand: ["ally"] });
    const vault = idOf(t.state, "f3");
    const run = runInstruction(t.state, { verb: "CaptureFromHand", amount: 1, under: "self" }, focus(0, vault), t.ctx, []);
    expect(capturedUnder(run, vault)).toHaveLength(1);
    expect(run.pendingEvents?.filter((event) => event.trigger === "cardCaptured") ?? []).toHaveLength(0);
  });

  it("904108:A:3 discards the rescued cards that are not Item attachments and keeps the Items in hand", () => {
    const t = table({ staging: ["f3"] });
    const vault = idOf(t.state, "f3");
    const ally = spawn(t.state, "10179", { zone: "captured", hostId: vault, seat: 0 }, "down");
    const item = spawn(ally.state, "10177", { zone: "captured", hostId: vault, seat: 0 }, "down");
    const rescued = runInstruction(item.state, { verb: "RescueRandomUnder" }, focus(0, vault), t.ctx, []);
    const both = runInstruction(rescued, { verb: "RescueRandomUnder" }, focus(0, vault), t.ctx, []);
    const run = runInstruction({ ...both, rescued: [ally.id, item.id], rescuedAll: [ally.id, item.id] }, { verb: "DiscardRescuedExceptItems" }, focus(0, vault), t.ctx, []);
    expect(run.cards[ally.id]?.zone).toBe("discard");
    expect(run.cards[item.id]?.zone).toBe("hand");
  });

  it("904109:A:1 and A:2 discard the top cards of the actor's own captured deck: a count, or the damage dealt", () => {
    const t = table({ engaged: ["f3"] });
    const enemy = idOf(t.state, "f3");
    const a = spawn(t.state, "ally", { zone: "captured", hostId: null, seat: 0 }, "down");
    const b = spawn(a.state, "ally", { zone: "captured", hostId: null, seat: 0 }, "down");
    const c = spawn(b.state, "ally", { zone: "captured", hostId: null, seat: 0 }, "down");
    const deck = setCapturedDeck(c.state, 0, [a.id, b.id, c.id]);
    expect(holds(deck, { kind: "captured", is: "deckNotEmpty" }, SCOPE, t.ctx)).toBe(true);
    const two = runInstruction(deck, { verb: "DiscardCapturedTop", own: true, amount: 2 }, focus(0, enemy), t.ctx, []);
    expect(capturedDeck(two, 0)).toEqual([c.id]);
    expect(two.cards[a.id]?.zone).toBe("discard");
    const more = runInstruction(two, { verb: "DiscardCapturedTop", own: true, amount: 2 }, focus(0, enemy), t.ctx, []);
    expect(capturedDeck(more, 0)).toEqual([]);
    expect(holds(more, { kind: "captured", is: "deckNotEmpty" }, SCOPE, t.ctx)).toBe(false);
  });
});
