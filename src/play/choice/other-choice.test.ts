import { describe, expect, it } from "vitest";

import { TABLES } from "../../ui/words/index.ts";
import { castOf } from "../store/other-player.ts";
import { onTableFor } from "../store/selectors.ts";
import { twoHanded } from "../store/seat-fixture.ts";
import type { MultiSheet, Sheet, WindowSheet } from "./sheet-types.ts";
import { hotCards, orInWindow, otherNote, windowDock } from "./other-choice.ts";

const { state, ctx, seats } = twoHanded();
const cast = castOf(state, ctx, 1);
const own = onTableFor(state, 0);
const names = { card: (id: string) => (id === seats[1].hero ? "Gimli" : id), line: () => null };
const wolf = seats[1].engaged[0] ?? "";

const asks = (...ids: string[]): Sheet =>
  ({ kind: "multi", key: "k", step: "", title: "", note: null, verb: "Defend", options: ids.map((id) => ({ id, label: id })), build: { kind: "Commit" }, allowEmpty: true, preselected: [], alternative: null }) as unknown as MultiSheet;

describe("a choice that reaches the other player's cards (issue 758)", () => {
  it("lights the cards the window draws and the asked player's own table does not, enemies first", () => {
    expect(hotCards(asks(seats[0].hero, seats[1].hero, wolf), cast, own)).toEqual([wolf, seats[1].hero]);
    expect(hotCards(asks(seats[0].hero), cast, own)).toEqual([]);
  });

  it("counts a card of the window as on the table, so the choice opens no tray", () => {
    const onTable = orInWindow(own, new Set([...cast.enemies, ...cast.characters]));
    expect(own(seats[1].hero)).toBe(false);
    expect(onTable(seats[1].hero)).toBe(true);
    expect(onTable(seats[0].hero)).toBe(true);
    // Their hand is not in the window.
    expect(onTable(seats[1].hand[0] ?? "")).toBe(false);
  });

  it("says in the dock where the card is, and says nothing in an action window", () => {
    const w = TABLES.en;
    expect(otherNote(asks(seats[1].hero), 1, [seats[1].hero], names, w)).toBe("Gimli is with Player 2: open Player 2's window.");
    expect(otherNote(asks(seats[1].hero, wolf), 1, [wolf, seats[1].hero], names, w)).toBe("2 of the cards are with Player 2: open Player 2's window.");
    expect(otherNote(asks(seats[0].hero), 1, [], names, w)).toBeNull();
    expect(otherNote({ kind: "window" } as WindowSheet, 1, [wolf], names, w)).toBeNull();
  });

  it("puts the sentence over a button that waits for a pick, hints on or off, and else before the note", () => {
    const w = TABLES.en;
    const dock = { primary: null, why: w.dockPickGlow, quiet: true, secondary: [], single: false } as const;
    expect(windowDock(dock, "There.", w)).toEqual({ dock: { primary: null, why: "There.", secondary: [], single: false }, note: null });
    expect(windowDock({ ...dock, why: null }, "There.", w)).toEqual({ dock: { ...dock, why: null }, note: "There." });
    expect(windowDock(dock, null, w).dock).toBe(dock);
  });
});
