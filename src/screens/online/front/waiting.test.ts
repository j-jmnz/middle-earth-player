import { describe, expect, it } from "vitest";

import type { OnlineGameRow } from "../../data/online-games";
import type { TableListRow } from "../table-list";
import { doorOf, waitingCount } from "./waiting";

const game = (over: Partial<OnlineGameRow>): OnlineGameRow => ({ roomCode: "r1", scenarioId: "s", seat: 0, other: null, state: "playing", turn: "mine", recap: null, thanked: null, updatedAt: 1, ...over });
const row = (over: Partial<TableListRow>): TableListRow => ({ code: "a", scenarioId: "s", other: null, line: "Your turn", detail: "Your turn", mine: true, waiting: false, recap: null, thanks: null, at: null, updatedAt: 1, ...over });

describe("waitingCount", () => {
  it("counts the games in play that ask the player", () => {
    const games = [game({ roomCode: "a" }), game({ roomCode: "b", turn: "theirs" }), game({ roomCode: "c", turn: null }), game({ roomCode: "d", state: "over" }), game({ roomCode: "e", state: "lobby" }), game({ roomCode: "f", state: "stopped" }), game({ roomCode: "g" })];
    expect(waitingCount(games)).toBe(2);
  });

  it("is none without a game", () => {
    expect(waitingCount([])).toBe(0);
  });
});

describe("doorOf", () => {
  it("is the table that has waited longest", () => {
    expect(doorOf([row({ code: "new", updatedAt: 90 }), row({ code: "old", updatedAt: 10 }), row({ code: "mid", updatedAt: 50 })])?.code).toBe("old");
  });

  it("skips tables that do not ask the player", () => {
    expect(doorOf([row({ code: "x", mine: false, updatedAt: 1 }), row({ code: "y", updatedAt: 5 })])?.code).toBe("y");
  });

  it("breaks a tie by the code, so the choice stays the same", () => {
    expect(doorOf([row({ code: "b", updatedAt: 7 }), row({ code: "a", updatedAt: 7 })])?.code).toBe("a");
  });

  it("is null when no table waits", () => {
    expect(doorOf([])).toBeNull();
    expect(doorOf([row({ mine: false })])).toBeNull();
  });
});
