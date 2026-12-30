import { describe, expect, it } from "vitest";

import { updateCard } from "../../../rules/core/state.ts";
import { spawn } from "../../../rules/core/zones.ts";
import { TABLES } from "../../../ui/words/index.ts";
import { castOf } from "./seats.ts";
import { onTableFor } from "../../store/selectors.ts";
import { twoHanded } from "../../store/seat-fixture.ts";
import type { Sheet, WindowSheet } from "../sheet-types.ts";
import { dockFor, type Choice } from "../table-choice.ts";
import { allElsewhere, hotCards, orInWindow, otherNote, windowDock } from "./other-choice.ts";

const { state, ctx, seats } = twoHanded();
const cast = castOf(state, ctx, 1);
const own = onTableFor(state, 0);
const names = { card: (id: string) => (id === seats[1].hero ? "Gimli" : id), line: () => null };
const wolf = seats[1].engaged[0] ?? "";

const asks = (...ids: string[]): Sheet =>
  ({ kind: "multi", key: "k", step: "", title: "", note: null, verb: "Defend", options: ids.map((id) => ({ id, label: id })), build: { kind: "Commit" }, allowEmpty: true, preselected: [], alternative: null }) as unknown as Sheet;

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

  it("leaves an attachment on their character to the tray: the window draws none", () => {
    const made = spawn(state, "ally", { zone: "play", seat: 1 });
    const game = updateCard(made.state, made.id, { host: seats[1].hero });
    const theirs = castOf(game, ctx, 1);
    expect(hotCards(asks(made.id), theirs, onTableFor(game, 0))).toEqual([]);
    expect(orInWindow(onTableFor(game, 0), new Set([...theirs.enemies, ...theirs.characters]))(made.id)).toBe(false);
  });

  it("dims nothing when every card asked about is theirs", () => {
    expect(allElsewhere(asks(seats[1].hero, wolf), [wolf, seats[1].hero])).toBe(true);
    expect(allElsewhere(asks(seats[0].hero, seats[1].hero), [seats[1].hero])).toBe(false);
    expect(allElsewhere(asks(seats[0].hero), [])).toBe(false);
  });
});

const w = TABLES.en;
const none: Choice = { key: "k", ids: [], shares: [] };
const says = (sheet: Sheet, hot: readonly string[], choice: Choice = none) => otherNote({ sheet, choice, other: { seat: 1, cast, hot }, names }, w);

describe("the dock's sentence while the window is closed", () => {
  it("says where the cards are, and nothing in an action window or at a table with no window", () => {
    expect(says(asks(seats[1].hero), [seats[1].hero])).toBe("Gimli is with Player 2: open Player 2's window.");
    expect(says(asks(seats[1].hero, wolf), [wolf, seats[1].hero])).toBe("2 of the cards are with Player 2: open Player 2's window.");
    expect(says(asks(seats[0].hero), [])).toBeNull();
    expect(says({ kind: "window" } as WindowSheet, [wolf])).toBeNull();
    expect(otherNote({ sheet: asks(wolf), choice: none, other: null, names }, w)).toBeNull();
    expect(otherNote({ sheet: asks(wolf), choice: none, other: { seat: null, cast, hot: [wolf] }, names }, w)).toBeNull();
  });

  it("names the picked card that is theirs, the only answer too, and no card once the pick is the asked player's own", () => {
    const sheet = asks(seats[0].hero, seats[1].hero, wolf);
    expect(says(sheet, [wolf, seats[1].hero], { ...none, ids: [seats[1].hero] })).toBe("Gimli is with Player 2: open Player 2's window.");
    expect(says(sheet, [wolf, seats[1].hero], { ...none, ids: [seats[0].hero] })).toBeNull();
  });

  it("names the cards that hold a share, not every card that can take one", () => {
    const sheet = { kind: "distribute", key: "k", total: 2, exact: true, purpose: { kind: "archery" }, options: [seats[0].hero, seats[1].hero].map((id) => ({ id, label: id, code: null, max: 2 })) } as unknown as Sheet;
    expect(says(sheet, [seats[1].hero])).toBe("Gimli is with Player 2: open Player 2's window.");
    expect(says(sheet, [seats[1].hero], { ...none, shares: [{ id: seats[0].hero, amount: 2 }] })).toBeNull();
  });
});

const pick = { kind: "pick", key: "k", step: "", title: "", note: null, verb: "Choose", options: [seats[0].hero, seats[1].hero].map((id) => ({ id, label: id, code: null, intent: { type: "Pass" } })), primary: null, alternative: null } as unknown as Sheet;
const multi = { ...asks(seats[0].hero, seats[1].hero), allowEmpty: false } as Sheet;
const trigger = { kind: "trigger", key: "k", step: "", title: "", timing: "Response", sourceId: null, note: null, hide: null, pass: null, options: [seats[0].hero, seats[1].hero].map((id) => ({ id, label: id, code: null, cardId: id, effectId: "e", timing: "Response", text: null, pay: null })) } as unknown as Sheet;
const table = { game: state, ctx, legal: [], names, w };

describe("where the dock says it", () => {
  it.each([["a pick", pick], ["a pick of several", multi], ["a Response", trigger]])("over the waiting button of %s, Beginner hints on or off", (_name, sheet) => {
    for (const quiet of [false, true]) {
      const said = windowDock(dockFor(sheet, none, table, { overlay: false, passLegal: false, surface: "table", quiet, w }), "There.");
      expect(said.dock.why).toBe("There.");
      expect(said.dock.quiet).toBeUndefined();
      expect(said.note).toBeNull();
    }
  });

  it("before the note when the button waits for nothing, or says how much is still to assign", () => {
    const ready = dockFor(pick, { ...none, ids: [seats[1].hero] }, table, { overlay: false, passLegal: false, surface: "table", w });
    expect(windowDock(ready, "There.")).toEqual({ dock: ready, note: "There." });
    const damage = { kind: "distribute", key: "k", step: "", title: "", note: "", total: 2, exact: true, purpose: { kind: "archery" }, options: [{ id: seats[1].hero, label: "", code: null, max: 2 }] } as unknown as Sheet;
    const share = dockFor(damage, none, table, { overlay: false, passLegal: false, surface: "table", w });
    expect(windowDock(share, "There.")).toEqual({ dock: share, note: "There." });
    expect(windowDock(ready, null).dock).toBe(ready);
  });
});
