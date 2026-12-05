// Who waits for the revealed cards' turns (docs/design-system-table.md, Motion, Reveal): the store's mark, and when it holds.
import { describe, expect, it } from "vitest";

import { twoHanded } from "../store/seat-fixture.ts";
import { createTableStore } from "../store/store.ts";
import { revealHolds } from "./reveal.ts";

describe("revealHolds", () => {
  it("holds while cards wait to be shown, on a canvas that moves", () => {
    expect(revealHolds(true, 1, false)).toBe(true);
    expect(revealHolds(true, 0.6, false)).toBe(true);
  });

  it("never holds with nothing revealed, under reduced motion, or on the reader table", () => {
    expect(revealHolds(false, 1, false)).toBe(false);
    expect(revealHolds(true, 0, false)).toBe(false);
    expect(revealHolds(true, 1, true)).toBe(false);
  });
});

describe("the store's mark", () => {
  const { state, ctx } = twoHanded();

  it("is off on a new table, stays off for an intent that reveals nothing, and is set and cleared by the table", () => {
    const store = createTableStore({ ctx, game: state });
    expect(store.getState().revealing).toBe(false);
    store.getState().dispatch({ type: "Pass" });
    expect(store.getState().moment?.steps.some((step) => step.kind === "reveal")).toBe(false);
    expect(store.getState().revealing).toBe(false);
    store.getState().setRevealing(true);
    expect(store.getState().revealing).toBe(true);
    // The table answers a window after the reveal in the same tap: the mark stays.
    store.getState().dispatch({ type: "Pass" });
    expect(store.getState().revealing).toBe(true);
    store.getState().setRevealing(false);
    expect(store.getState().revealing).toBe(false);
  });

  it("is cleared by an Undo: the table went back", () => {
    const store = createTableStore({ ctx, game: state });
    store.getState().dispatch({ type: "Pass" });
    store.getState().setRevealing(true);
    expect(store.getState().undo()).toBe(true);
    expect(store.getState().revealing).toBe(false);
  });
});
