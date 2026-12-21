// Rules: alep.the-mirror-of-galadriel-2-villain-gandalf, alep.turncoat (data/rules/entries.json); ledger line 506087:B:2.
// Gandalf's Villain side: the top card of each deck lies faceup, an ally or an attachment that could be played is played (any hero pays, an ally gains turncoat), a unique one with a copy in play is discarded, an event is offered.
import { describe, expect, it } from "vitest";

import type { Effect } from "../../../../catalog/boundary.ts";
import { definePrinted } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { withSeat } from "../../../core/state.ts";
import { settle } from "../../../engine/machine.ts";
import { reduce, type ReduceContext } from "../../../engine/reduce.ts";
import { deckPlayIcons, deckTopFaceUp, playableFromDeck } from "../../../player/deck-play.ts";
import { playWindowReason } from "../../../player/planning.ts";
import { idOf, tableFromLayout } from "../../../../../test/harness/scene-kit.ts";
import { spawn } from "../../../core/zones.ts";

const ALLY = definePrinted({ code: "t-ally", name: "Test Ally", type: "ally", cost: 2, sphere: "spirit", health: 2, attack: 1, defense: 1, willpower: 3 });
const KING = definePrinted({ code: "t-king", name: "Test King", type: "ally", cost: 1, sphere: "lore", health: 2, attack: 1, defense: 1, willpower: 1, isUnique: true });
const BLADE = definePrinted({ code: "t-blade", name: "Test Blade", type: "attachment", cost: 1, sphere: "tactics", traits: ["Weapon"] });
const WISH = definePrinted({ code: "t-wish", name: "Test Wish", type: "event", cost: 1, sphere: "lore" });
// The event has an Action record, so the app applies its text.
const WISH_RECORD: Effect = { id: "t-wish:action:1", cardCode: "t-wish", lines: ["t-wish:A:1"], timing: "action", instructions: [{ verb: "Draw" }] };
const table = (resources: number, extra: Record<string, unknown> = {}) => {
  const made = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", heroResources: resources, ...extra });
  const cards = new Map([...made.ctx.cards, ...[ALLY, KING, BLADE, WISH].map((card) => [card.code, card] as const)]);
  return { ...made, ctx: { ...made.ctx, cards, effects: [...made.ctx.effects, WISH_RECORD] } };
};
// The deck of the first seat is these codes, the first on top, and Gandalf shows his Villain side.
function stacked(state: ScenarioState, ...codes: string[]): ScenarioState {
  let next: ScenarioState = { ...state, mirror: { modules: {}, topFaceup: true } };
  const ids: string[] = [];
  for (const code of codes) {
    const made = spawn(next, code, { zone: "deck", seat: 0 });
    next = made.state;
    ids.push(made.id);
  }
  const seat = next.seats[0];
  return seat ? withSeat(next, 0, { ...seat, deck: [...ids, ...seat.deck.filter((id) => !ids.includes(id))] }) : next;
}
// The table settled, a choice of the hero that pays answered with its first option.
function settled(made: { ctx: ReduceContext }, state: ScenarioState): ScenarioState {
  let next = settle(state, made.ctx, []);
  for (let guard = 0; guard < 20 && next.window?.kind === "choose"; guard += 1) next = reduce(next, { type: "Choose", optionId: next.window.options[0] ?? "" }, made.ctx).state;
  return next;
}

describe("506087 Gandalf (B:2) the top card faceup", () => {
  it("shows every deck's top card faceup only on his Villain side", () => {
    const made = table(1);
    const on = stacked(made.state, "t-ally");
    expect(deckTopFaceUp(on, 0, made.ctx)).toBe(true);
    expect(deckTopFaceUp(made.state, 0, made.ctx)).toBe(false);
  });

  it("plays an ally from the top, any hero paying whatever its sphere, and the ally gains turncoat", () => {
    const made = table(1);
    const state = stacked(made.state, "t-ally", "f0");
    const after = settled(made, state);
    const ally = idOf(after, "t-ally~turned");
    expect(after.cards[ally]?.zone).toBe("engaged");
    expect(after.cards[ally]?.controller).toBe(0);
    const held = (state: ScenarioState): number => Object.values(state.cards).filter((card) => card.zone === "heroes").reduce((sum, card) => sum + card.resources, 0);
    expect(held(state) - held(after)).toBe(2);
  });

  it("asks the player which heroes pay when the resources are not all needed", () => {
    const made = table(2);
    const state = stacked(made.state, "t-ally", "f0");
    const asked = settle(state, made.ctx, []);
    expect(asked.window?.kind).toBe("choose");
    expect(asked.cards[idOf(asked, "t-ally")]?.zone).toBe("deck");
    expect(idOf(settled(made, state), "t-ally~turned")).toBeTruthy();
  });

  it("keeps an ally on top whose cost the heroes cannot pay", () => {
    const made = table(0);
    const after = settled(made, stacked(made.state, "t-ally"));
    expect(after.seats[0]?.deck[0]).toBe(idOf(after, "t-ally"));
    expect(after.cards[idOf(after, "t-ally")]?.zone).toBe("deck");
  });

  it("discards a unique top card with a copy in play and turns up the next, which is then played", () => {
    const made = table(2, { play: ["t-king"] });
    const after = settled(made, stacked(made.state, "t-king", "t-blade", "f0"));
    const dead = Object.values(after.cards).find((card) => card.code === "t-king" && card.zone === "discard");
    expect(dead).toBeDefined();
    const blade = Object.values(after.cards).find((card) => card.code === "t-blade");
    expect(blade?.zone).toBe("play");
    expect(blade?.host).toMatch(/.+/);
  });

  it("plays an attachment from the top onto a hero (the only host here) and does not turn it", () => {
    const made = table(1);
    const after = settled(made, stacked(made.state, "t-blade", "f0"));
    const blade = Object.values(after.cards).find((card) => card.code === "t-blade");
    expect(blade?.zone).toBe("play");
    expect(blade?.code).toBe("t-blade");
  });

  it("offers an event on top as an Action with any hero paying, and does not force it", () => {
    const made = table(1);
    const state = settled(made, stacked(made.state, "t-wish", "f0"));
    const id = idOf(state, "t-wish");
    expect(state.cards[id]?.zone).toBe("deck");
    expect(playableFromDeck(state, id, 0, made.ctx)).toBe(true);
    const hero = Object.values(state.cards).find((card) => card.zone === "heroes")?.id ?? "";
    expect(deckPlayIcons(state, hero, id, made.ctx)).toContain("leadership");
    expect(playWindowReason({ ...state, window: { kind: "pass" }, mode: "planning", activeSeat: 0 }, id, made.ctx)).toBeNull();
  });

  it("does nothing while Gandalf shows his hero side", () => {
    const made = table(2);
    const state = { ...stacked(made.state, "t-ally"), mirror: { modules: {} } };
    expect(settled(made, state).cards[idOf(state, "t-ally")]?.zone).toBe("deck");
  });
});
