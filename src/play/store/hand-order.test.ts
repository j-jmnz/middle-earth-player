// The order the player keeps their hand in (hand-order.ts): only how the hand is drawn. The engine's hand, which a random discard and the online table read, never moves.
import { describe, expect, it } from "vitest";

import { definePrinted } from "../../rules/core/printed.ts";
import { afterDraw, inHandOrder, orderOf, sortedHand, withMoved, withOrder } from "./hand-order.ts";
import { twoHanded } from "./seat-fixture.ts";
import { createTableStore } from "./store.ts";

const same = (id: string) => id;

describe("the hand in the player's order", () => {
  it("shows the hand as drawn while the player has ordered nothing", () => {
    const hand = ["a", "b", "c"];
    expect(inHandOrder(hand, [], same)).toBe(hand);
    expect(inHandOrder(hand, ["a", "b", "c"], same)).toBe(hand);
  });

  it("puts a card the order does not name at the right end, in the order drawn", () => {
    expect(inHandOrder(["a", "b", "new", "c", "newer"], ["c", "a", "b"], same)).toEqual(["c", "a", "b", "new", "newer"]);
  });

  it("passes over a card that has left the hand", () => {
    expect(inHandOrder(["a", "c"], ["c", "gone", "a"], same)).toEqual(["c", "a"]);
  });

  it("moves one card and keeps the others in order, inside the hand's ends", () => {
    expect(withMoved(["a", "b", "c", "d"], "a", 2)).toEqual(["b", "c", "a", "d"]);
    expect(withMoved(["a", "b", "c", "d"], "d", 0)).toEqual(["d", "a", "b", "c"]);
    expect(withMoved(["a", "b", "c"], "b", 9)).toEqual(["a", "c", "b"]);
    expect(withMoved(["a", "b"], "x", 0)).toEqual(["a", "b"]);
  });
});

describe("Sort hand", () => {
  const cards = new Map(
    [
      definePrinted({ code: "gandalf", name: "Gandalf", type: "ally", sphere: "neutral", cost: 5 }),
      definePrinted({ code: "sneak", name: "Sneak Attack", type: "event", sphere: "leadership", cost: 1 }),
      definePrinted({ code: "steward", name: "Steward of Gondor", type: "attachment", sphere: "leadership", cost: 2 }),
      definePrinted({ code: "stand", name: "Stand and Fight", type: "event", sphere: "spirit", cost: null, costX: true }),
      definePrinted({ code: "faramir", name: "Faramir", type: "ally", sphere: "leadership", cost: 4 }),
      definePrinted({ code: "boon", name: "A boon", type: "treasure", cost: null }),
    ].map((card) => [card.code, card]),
  );
  const hand = ["boon", "stand", "gandalf", "sneak", "faramir", "steward"];
  const printed = (id: string) => cards.get(id);

  it("groups the types, the cheaper card first in each", () => {
    expect(sortedHand(hand, "type", printed)).toEqual(["faramir", "gandalf", "steward", "sneak", "stand", "boon"]);
  });

  it("goes from the cheapest to the dearest, then X, then a card with no cost", () => {
    expect(sortedHand(hand, "cost", printed)).toEqual(["sneak", "steward", "faramir", "gandalf", "stand", "boon"]);
  });

  it("groups the spheres in the app's own order, neutral and none after them", () => {
    expect(sortedHand(hand, "sphere", printed)).toEqual(["faramir", "steward", "sneak", "stand", "gandalf", "boon"]);
  });

  it("goes back to the hand as drawn", () => {
    expect(inHandOrder(hand, sortedHand(hand, "drawn", printed), same)).toBe(hand);
  });
});

describe("the order in the table store", () => {
  const duo = twoHanded();
  const [first, second, third] = duo.seats[0].hand as [string, string, string];
  const table = () => createTableStore({ ctx: duo.ctx, game: duo.state });
  const shown = (store: ReturnType<typeof table>) => inHandOrder(store.getState().game.seats[0]?.hand ?? [], orderOf(store.getState().handOrders, 0), same);

  it("changes nothing of the game", () => {
    const store = table();
    const before = store.getState();
    before.setHandOrder(0, [third, first, second]);
    expect(store.getState().game).toBe(before.game);
    expect(store.getState().legal).toBe(before.legal);
    expect(shown(store)).toEqual([third, first, second]);
  });

  it("keeps each seat's own", () => {
    const store = table();
    store.getState().setHandOrder(1, duo.seats[1].hand.toReversed());
    expect(orderOf(store.getState().handOrders, 0)).toEqual([]);
    expect(orderOf(store.getState().handOrders, 1)).toEqual(duo.seats[1].hand.toReversed());
  });

  it("puts a played card back in its place on Undo", () => {
    const store = table();
    store.getState().setHandOrder(0, [third, first, second]);
    expect(store.getState().dispatch({ type: "PlayCard", cardId: first, payments: [] })).toBe(true);
    expect(shown(store)).toEqual([third, second]);
    store.getState().undo();
    expect(shown(store)).toEqual([third, first, second]);
  });

  it("puts a card drawn again at the right end, not where it once was", () => {
    const orders = withOrder([], 0, [third, first, second]);
    const [own, ...others] = duo.state.seats;
    const without: typeof duo.state = { ...duo.state, seats: [{ ...own, hand: [second, third] }, ...others] };
    const kept = afterDraw(orders, duo.state, without);
    expect(kept).toBe(orders);
    const again = afterDraw(kept, without, duo.state);
    expect(orderOf(again, 0)).toEqual([third, second]);
    expect(inHandOrder([second, third, first], orderOf(again, 0), same)).toEqual([third, second, first]);
  });

  it("starts a new deal with the hand as drawn, though its cards have the same ids", () => {
    expect(afterDraw(withOrder([], 0, [third, first]), duo.state, { ...duo.state, seed: duo.state.seed + 1 })).toEqual([]);
  });
});
