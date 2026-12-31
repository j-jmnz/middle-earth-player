// What a swipe up on a hand card shown large does (docs/design-system-table.md, The hand in the large view): what a tap on it does, where the tap does something
// and sends nothing. Rules: rr.action-windows (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { legalIntents } from "../../rules/engine/reduce.ts";
import { twoHanded } from "../store/seat-fixture.ts";

import { windowSheet } from "./bar-sheets.ts";
import type { SheetNames } from "./sheet-types.ts";
import { sheetFor } from "./sheets.ts";
import { pickResult } from "./pick-route.ts";
import { swipeTaps, type SwipeMoment } from "./swipe-tap.ts";
import { choiceFor, dockFor, onlyAnswer } from "./table-choice.ts";

// The planning window with two free allies and one card no hero can pay for in the acting seat's hand.
const { state, ctx, seats } = twoHanded();
const hand = seats[0].hand;
const names: SheetNames = { card: (id) => id, line: () => null };

function moment(over: Partial<SwipeMoment> = {}): SwipeMoment {
  const legal = legalIntents(state, ctx);
  const sheet = sheetFor(state, ctx, legal, names) ?? windowSheet(state, ctx, legal, names);
  const table = { game: state, ctx, legal, names };
  const only = onlyAnswer(sheet, legal);
  const choice = choiceFor(sheet, null, only);
  const dock = dockFor(sheet, choice, table, { overlay: false, passLegal: true, surface: "table", single: only != null });
  return { sheet, choice, dock, table, panelOpen: false, reader: false, peeking: false, ...over };
}

describe("swipeTaps", () => {
  it("is on for a card a tap would play, and off for one a tap would only show", () => {
    const at = moment();
    // The third card is of a sphere no hero has: a tap on it opens its preview.
    expect(hand.map((id) => pickResult(at.sheet, at.choice, id, at.table, at.dock).kind)).toEqual(["open", "open", "none"]);
    expect(hand.map((id) => swipeTaps(at, id))).toEqual([true, true, false]);
  });

  it("is off at a peek, where a tap only shows the card", () => {
    expect(hand.map((id) => swipeTaps(moment({ peeking: true }), id))).toEqual([false, false, false]);
  });

  it("folds an open tray, as the tap does", () => {
    expect(hand.map((id) => swipeTaps(moment({ panelOpen: true }), id))).toEqual([true, true, true]);
  });

  it("never sends the moment's one answer", () => {
    const at = moment();
    const card = hand[0] ?? "";
    const sheet = { kind: "pick", key: "one", options: [{ id: card }], count: 1 } as unknown as SwipeMoment["sheet"];
    const dock = { ...at.dock, single: true, primary: { label: "Discard", testID: "p", action: { kind: "intent", intent: { type: "Pass" } } } } as unknown as SwipeMoment["dock"];
    expect(pickResult(sheet, at.choice, card, at.table, dock).kind).toBe("primary");
    expect(swipeTaps({ ...at, sheet, dock }, card)).toBe(false);
  });
});
