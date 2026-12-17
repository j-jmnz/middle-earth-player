// What the table list reads of an online game's end (docs/architecture.md, Online session): a lost or won game is over although the room's phase stays playing.
import { describe, expect, it } from "vitest";

import type { Session } from "./types.ts";
import { gameOver } from "./view.ts";

const withGame = (game: { lost: boolean; stageCleared: boolean } | null): Session => ({ confirmed: game }) as unknown as Session;

describe("gameOver", () => {
  it("is false before a deal and while the game goes on", () => {
    expect(gameOver(withGame(null))).toBe(false);
    expect(gameOver(withGame({ lost: false, stageCleared: false }))).toBe(false);
  });

  it("is true for a lost game and for a cleared last stage", () => {
    expect(gameOver(withGame({ lost: true, stageCleared: false }))).toBe(true);
    expect(gameOver(withGame({ lost: false, stageCleared: true }))).toBe(true);
  });
});
