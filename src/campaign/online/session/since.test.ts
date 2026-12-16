// What a player missed (since.ts): the other player's moves after the last number this device showed, as a pure function of that number, the entries and the seat.
import { describe, expect, it } from "vitest";

import type { Entry } from "../protocol/index.ts";
import { lastOtherMove, missedMoves } from "./since.ts";

const intent = (n: number, seat: 0 | 1, body: unknown = { type: "Pass" }, more: object = {}): Entry => ({ n, seat, id: `m${n}`, kind: "intent", intent: body as never, ...more }) as Entry;
const undo = (n: number, seat: 0 | 1, takes: number): Entry => ({ n, seat, id: `m${n}`, kind: "undo", takes });
const proposal = (n: number, seat: 0 | 1): Entry => ({ n, seat, id: `m${n}`, kind: "proposal", what: { kind: "resign" } }) as Entry;

const LOG = [intent(1, 0), intent(2, 1), intent(3, 0, { type: "DeclineTravel" }), intent(4, 1, { type: "Keep" }), intent(5, 0)];

describe("missedMoves", () => {
  it("lists the other seat's moves after the shown number, oldest first", () => {
    expect(missedMoves(1, LOG, 1).map((move) => move.n)).toEqual([3, 5]);
    expect(missedMoves(1, LOG, 0).map((move) => move.n)).toEqual([2, 4]);
    expect(missedMoves(0, LOG, 1).map((move) => move.intent.type)).toEqual(["Pass", "DeclineTravel", "Pass"]);
  });

  it("lists nothing when the log ends at the shown number or before it", () => {
    expect(missedMoves(5, LOG, 1)).toEqual([]);
    expect(missedMoves(9, LOG, 1)).toEqual([]);
    expect(missedMoves(3, [], 1)).toEqual([]);
  });

  it("lists nothing for a copy with no shown number (an older copy, or the first open of a deal) and for a spectator", () => {
    expect(missedMoves(null, LOG, 1)).toEqual([]);
    expect(missedMoves(0, LOG, null)).toEqual([]);
  });

  it("leaves out the player's own moves, a move the other player took back, a void entry, a proposal and an intent the schema refuses", () => {
    const log = [intent(1, 0), intent(2, 0, { type: "Keep" }), undo(3, 0, 2), intent(4, 0, { type: "DeclineTravel" }, { void: true }), proposal(5, 0), intent(6, 0, { type: "NoSuchIntent" }), intent(7, 0, { type: "DeclineEngage" })];
    expect(missedMoves(0, log, 1).map((move) => move.n)).toEqual([1, 7]);
  });

  it("keeps a move the player's own Undo did not take, and a move a later Undo of the same seat leaves", () => {
    const log = [intent(1, 0), undo(2, 1, 1), intent(3, 0, { type: "Keep" })];
    expect(missedMoves(0, log, 1).map((move) => move.n)).toEqual([1, 3]);
  });
});

describe("lastOtherMove", () => {
  it("is the other player's last standing move", () => {
    expect(lastOtherMove(LOG, 1)?.n).toBe(5);
    expect(lastOtherMove(LOG, 0)?.n).toBe(4);
    expect(lastOtherMove([intent(1, 0), intent(2, 0, { type: "Keep" }), undo(3, 0, 2)], 1)?.n).toBe(1);
  });

  it("is null for no move, a spectator, and a last move the schema refuses", () => {
    expect(lastOtherMove([], 1)).toBeNull();
    expect(lastOtherMove([intent(1, 1)], 1)).toBeNull();
    expect(lastOtherMove(LOG, null)).toBeNull();
    expect(lastOtherMove([intent(1, 0, { type: "NoSuchIntent" })], 1)).toBeNull();
  });
});
