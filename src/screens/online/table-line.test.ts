// The dock's line at an online table: a finished game says nothing, so the outcome sheet shows for both players.
import { describe, expect, it } from "vitest";

import { dockLine } from "./table-line";

type Game = Parameters<typeof dockLine>[0]["game"];
const open = { lost: false, stageCleared: false, activeSeat: 0, window: { kind: "defense" } } as unknown as Game;

describe("dockLine", () => {
  it("names the other player's decision while they decide", () => {
    expect(dockLine({ game: open, watching: true, seatNames: ["Aragorn", "Gimli"], stuck: null })).toBe("Waiting for Aragorn to choose a defender");
  });

  it("says why no move can go when the player is not watching", () => {
    expect(dockLine({ game: open, watching: false, seatNames: ["Aragorn", "Gimli"], stuck: "The game is over" })).toBe("The game is over");
    expect(dockLine({ game: open, watching: false, seatNames: [], stuck: null })).toBeNull();
  });

  it("gives no line once the game is lost or won", () => {
    for (const game of [{ ...open, lost: true } as Game, { ...open, stageCleared: true } as Game]) {
      expect(dockLine({ game, watching: true, seatNames: ["Aragorn", "Gimli"], stuck: "x" })).toBeNull();
    }
  });
});
