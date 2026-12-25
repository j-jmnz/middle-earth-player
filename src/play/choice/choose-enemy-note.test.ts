import { describe, expect, it } from "vitest";
import { chooseEnemyNote } from "./sheet-notes.ts";

// Tied enemies (rr.engagement-check, rr.step-6-2): an engagement tie is the first player's choice, an attack tie the attacked seat's (`enemyStep`).
describe("chooseEnemyNote", () => {
  const two = { seatCount: 2, firstPlayer: 0 } as const;
  it("names the first player for an engagement tie, whichever seat is engaged", () => {
    expect(chooseEnemyNote(two, { reason: "engagement", seat: 1 })).toBe("These enemies are tied by the rules. Player 1 chooses.");
  });
  it("names the attacked seat for an attack tie, not the first player", () => {
    expect(chooseEnemyNote(two, { reason: "attack", seat: 1 })).toBe("These enemies are tied by the rules. Player 2 chooses.");
  });
  it("names no player in a one-player game", () => {
    expect(chooseEnemyNote({ seatCount: 1, firstPlayer: 0 } as const, { reason: "attack", seat: 0 })).toBe("These enemies are tied by the rules.");
  });
});
