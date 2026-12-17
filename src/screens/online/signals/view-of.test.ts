// What this player shows the other seat (docs/design-system-table.md, Live signals): places by where a card stands, a hand card named only on an Open hands table, a drag in place of a look on the same card, and the empty view for nothing.
import { describe, expect, it } from "vitest";

import { EMPTY_VIEW } from "../../../campaign/online/protocol";
import { twoHanded } from "../../../play/store/seat-fixture";

import { placeOf, viewOf, type Shown } from "./view-of";

const { state, seats } = twoHanded();
const hand = seats[0].hand[0] ?? "";
const hero = seats[0].hero;
const none: Shown = { selected: null, rest: null, hover: null, open: null, drag: null };

describe("the place of a card", () => {
  it("is a table card's instance, and a hand card's only while Open hands is on", () => {
    expect(placeOf(state, hero, false)).toBe(`c:${hero}`);
    expect(placeOf(state, hand, false)).toBe("h");
    expect(placeOf(state, hand, true)).toBe(`h:${hand}`);
  });

  it("is null for no card and for a card the table does not hold", () => {
    expect(placeOf(state, null, true)).toBeNull();
    expect(placeOf(state, "i9999", true)).toBeNull();
  });
});

describe("the view", () => {
  it("is the empty view when the hand is on nothing", () => {
    expect(viewOf(state, none, false)).toBe(EMPTY_VIEW);
    expect(viewOf(state, { ...none, selected: "i9999" }, false)).toBe(EMPTY_VIEW);
  });

  it("holds the look, the pick and the open card, the pointer first of the two looks", () => {
    expect(viewOf(state, { ...none, hover: hero, rest: seats[0].hand[1] ?? "", selected: hand, open: hero }, false)).toEqual({ k: "v", l: `c:${hero}`, p: "h", o: `c:${hero}`, d: null });
    expect(viewOf(state, { ...none, rest: hero }, false).l).toBe(`c:${hero}`);
  });

  it("holds a drag with its point in thousandths, and leaves the look off the dragged card", () => {
    const view = viewOf(state, { ...none, rest: hand, selected: hand, drag: { id: hand, x: 0.123456, y: 1.4 } }, true);
    expect(view).toEqual({ k: "v", l: null, p: `h:${hand}`, o: null, d: { at: `h:${hand}`, x: 0.123, y: 1 } });
  });

  it("names no hand card without Open hands, drag included", () => {
    const view = viewOf(state, { ...none, selected: hand, drag: { id: hand, x: 0.5, y: 0.5 } }, false);
    expect(JSON.stringify(view)).not.toContain(hand);
  });
});
