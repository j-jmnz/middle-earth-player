// What this player's hand shows, sent (docs/design-system-table.md, Live signals): the pick, the finger, the drag, the pointer and the open card join into one view that goes to the sender when any of them changes, and the empty view when the table goes.
import { describe, expect, it } from "vitest";

import { EMPTY_VIEW, type ViewSignal } from "../../../campaign/online/protocol";
import { attentionOf } from "../../../play/store/attention";
import { twoHanded } from "../../../play/store/seat-fixture";
import { createTableStore } from "../../../play/store/store";

import { createViewSource } from "./send";

const { state, ctx, seats } = twoHanded();
const hero = seats[0].hero;
const hand = seats[0].hand[0] ?? "";

function rig() {
  const table = createTableStore({ ctx, game: state, online: { seat: 0, names: ["Aragorn", "Gimli"], send: () => null, resign: () => null, undo: () => null } });
  const attention = attentionOf(table);
  const shown: ViewSignal[] = [];
  const source = createViewSource(table, attention, { show: (view) => shown.push(view) });
  return { table, attention, shown, source };
}

describe("the view source", () => {
  it("shows the empty view at the start and the pick when the table picks a card", () => {
    const { table, shown, source } = rig();
    source.start();
    expect(shown.at(-1)).toBe(EMPTY_VIEW);
    table.getState().select(hero);
    expect(shown.at(-1)).toEqual({ k: "v", l: null, p: `c:${hero}`, o: null, d: null });
  });

  it("follows a resting finger, the pointer, the card open large and a drag with its point", () => {
    const { attention, shown, source } = rig();
    source.start();
    attention.rest(hero);
    expect(shown.at(-1)).toMatchObject({ l: `c:${hero}` });
    attention.rest(null);
    source.hover(hero);
    expect(shown.at(-1)).toMatchObject({ l: `c:${hero}` });
    source.hover(null);
    source.open(hero);
    expect(shown.at(-1)).toMatchObject({ o: `c:${hero}` });
    source.open(null);
    attention.drag(hand, 0.25, 0.5);
    expect(shown.at(-1)).toMatchObject({ d: { at: "h", x: 0.25, y: 0.5 } });
    attention.drag("", 0, 0);
    expect(shown.at(-1)).toBe(EMPTY_VIEW);
  });

  it("names a hand card only while the table's Open hands is on", () => {
    const { table, shown, source } = rig();
    source.start();
    table.getState().setOpenHands(true);
    table.getState().select(hand);
    expect(shown.at(-1)).toMatchObject({ p: `h:${hand}` });
    table.getState().setOpenHands(false);
    expect(shown.at(-1)).toMatchObject({ p: "h" });
  });

  it("shows the empty view when it stops, and listens no more", () => {
    const { table, attention, shown, source } = rig();
    const stop = source.start();
    attention.rest(hero);
    stop();
    expect(shown.at(-1)).toBe(EMPTY_VIEW);
    const count = shown.length;
    attention.rest(null);
    table.getState().select(hero);
    expect(shown).toHaveLength(count);
  });

  it("is one attention for a table store", () => {
    const { table, attention } = rig();
    expect(attentionOf(table)).toBe(attention);
  });
});
