import { describe, expect, it } from "vitest";

import { expectOk } from "../../rules/core/test-fixture.ts";
import { reduce, type PlayerIntent } from "../../rules/engine/reduce.ts";
import { twoHanded } from "./seat-fixture.ts";
import { createTableStore, type OnlineSend } from "./store.ts";
import { peekTo } from "./use-peek.ts";

// The table of an online game (docs/architecture.md, Online session, The screens): the intents go to the room, the table follows the states the room's store gives back, and the player's seat stands where the acting seat does in local play.
const { state, ctx } = twoHanded();

function table(seat: number, send: OnlineSend["send"] = () => null, peekReturn = false) {
  const sent: string[] = [];
  const online: OnlineSend = { seat, names: ["Frodo", "Sam"], send: (intent) => (sent.push(intent.type), send(intent)), resign: () => (sent.push("resign"), null), undo: () => (sent.push("undo"), null), peekReturn: () => peekReturn };
  return { store: createTableStore({ ctx, game: state, online }), sent };
}

describe("an online table", () => {
  it("draws the player's own seat, whichever seat the engine asks, and says it waits when the engine asks the other seat", () => {
    const mine = table(0);
    expect(mine.store.getState()).toMatchObject({ mySeat: 0, watching: false });
    const other = table(1);
    expect(other.store.getState()).toMatchObject({ mySeat: 1, watching: true });
    expect(other.store.getState().seatNames).toEqual(["Frodo", "Sam"]);
  });

  it("sends an intent to the room and leaves the table to the room's state", () => {
    const { store, sent } = table(0);
    expect(store.getState().dispatch({ type: "Pass" })).toBe(true);
    expect(sent).toEqual(["Pass"]);
    expect(store.getState().game).toBe(state);
    const after = expectOk(reduce(state, { type: "Pass" }, ctx)).state;
    store.getState().adopt(after, { moves: [], names: ["Frodo", "Sam"], undoable: { type: "Pass" } });
    expect(store.getState().game).toBe(after);
    // The step list of the player's own move is the banner's, and the move can be taken back.
    expect(store.getState().moment).toMatchObject({ kind: "sent", before: state, after });
    expect(store.getState().history).toHaveLength(1);
  });

  it("refuses a move the engine refuses, and a move the session refuses, with their words, and sends nothing for the first", () => {
    const wrong: PlayerIntent = { type: "Quest", cardIds: ["nobody"] } as unknown as PlayerIntent;
    const first = table(0);
    expect(first.store.getState().dispatch(wrong)).toBe(false);
    expect(first.sent).toEqual([]);
    expect(first.store.getState().refusal).not.toBeNull();
    const second = table(0, () => "Waiting for the table");
    expect(second.store.getState().dispatch({ type: "Pass" })).toBe(false);
    expect(second.store.getState().refusal).toBe("Waiting for the table");
  });

  it("answers nothing while the other player decides", () => {
    const { store, sent } = table(1);
    expect(store.getState().dispatch({ type: "Pass" })).toBe(false);
    expect(sent).toEqual([]);
    expect(store.getState().refusal).toBe("It is not your turn to answer.");
  });

  it("takes the other player's move from the room with its steps, and flips between waiting and asking", () => {
    const { store } = table(1);
    const after = { ...expectOk(reduce(state, { type: "Pass" }, ctx)).state, activeSeat: 1 };
    store.getState().adopt(after, { moves: [{ intent: { type: "Pass" }, steps: [] }], names: ["Frodo", "Sam"], undoable: null });
    expect(store.getState().game).toBe(after);
    expect(store.getState().watching).toBe(false);
    store.getState().adopt({ ...after }, { moves: [], names: ["Frodo", "Sam"], undoable: null });
    expect(store.getState().watching).toBe(false);
  });

  it("peeks only at the other player, and takes the way back to the player's own seat", () => {
    const { store } = table(1);
    peekTo(store, 1);
    expect(store.getState().viewedSeat).toBeNull();
    peekTo(store, 0);
    expect(store.getState().viewedSeat).toBe(0);
    peekTo(store, null);
    expect(store.getState().viewedSeat).toBeNull();
  });

  it("keeps the look at the other player's area through their moves", () => {
    const { store } = table(1);
    peekTo(store, 0);
    const after = expectOk(reduce(state, { type: "Pass" }, ctx)).state;
    store.getState().adopt(after, { moves: [{ intent: { type: "Pass" }, steps: [] }], names: ["Frodo", "Sam"], undoable: null });
    expect(store.getState().game).toBe(after);
    expect(store.getState().viewedSeat).toBe(0);
  });

  it("goes back to the player's own area when their decision comes, with Back to your area on your turn on", () => {
    const kept = table(1);
    const back = table(1, () => null, true);
    const after = { ...expectOk(reduce(state, { type: "Pass" }, ctx)).state, activeSeat: 1 };
    for (const one of [kept, back]) {
      peekTo(one.store, 0);
      expect(one.store.getState().watching).toBe(true);
      one.store.getState().adopt(after, { moves: [{ intent: { type: "Pass" }, steps: [] }], names: ["Frodo", "Sam"], undoable: null });
      expect(one.store.getState().watching).toBe(false);
    }
    expect(kept.store.getState().viewedSeat).toBe(0);
    expect(back.store.getState().viewedSeat).toBeNull();
  });

  it("sends Resign and Undo to the room as the room's own proposal and take-back", () => {
    const { store, sent } = table(0);
    expect(store.getState().dispatch({ type: "Resign" })).toBe(true);
    const after = expectOk(reduce(state, { type: "Pass" }, ctx)).state;
    store.getState().adopt(after, { moves: [], names: ["Frodo", "Sam"], undoable: { type: "Pass" } });
    expect(store.getState().undo()).toBe(true);
    expect(sent).toEqual(["resign", "undo"]);
  });
});
