// The hand a card shown large steps through (docs/design-system-table.md, The hand in the large view): the one the table draws, and none while it is hidden.
import { describe, expect, it } from "vitest";

import { drawnHand, type HandView } from "./preview-hand.ts";
import { twoHanded } from "../../store/seat-fixture.ts";

const { state: game, seats } = twoHanded();
const [first, second] = [seats[0].hand, seats[1].hand];
const view = (over: Partial<HandView>): HandView => ({ game: { ...game, activeSeat: 0 }, viewedSeat: null, mySeat: null, spectating: false, openHands: false, handOrders: [], ...over });

describe("drawnHand", () => {
  it("is the acting seat's hand, in the order the player keeps it", () => {
    expect(drawnHand(view({}))).toEqual(first);
    expect(drawnHand(view({ handOrders: [[...first].reverse()] }))).toEqual([...first].reverse());
  });

  it("is the peeked seat's hand in local play, which the table draws", () => {
    expect(drawnHand(view({ viewedSeat: 1 }))).toEqual(second);
  });

  it("holds no card of a hand the table hides: the other player's online, and any for a spectator", () => {
    expect(drawnHand(view({ mySeat: 0, viewedSeat: 1 }))).toEqual([]);
    expect(drawnHand(view({ spectating: true, mySeat: 0 }))).toEqual([]);
    expect(drawnHand(view({ mySeat: 0, viewedSeat: 1, openHands: true }))).toEqual(second);
  });

  it("is the online player's own hand while the other seat decides", () => {
    expect(drawnHand(view({ game: { ...game, activeSeat: 1 }, mySeat: 0 }))).toEqual(first);
  });
});
