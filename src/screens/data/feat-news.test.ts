// The telling of a game's feats (feat-news.ts): one haptic for a telling, a new telling after an Undo, and a set that stays small.
import { describe, expect, it } from "vitest";

import { firstTelling, forgetFeatNews } from "./feat-news";

describe("firstTelling", () => {
  it("is true once for a game, and again after an Undo forgets it", () => {
    expect(firstTelling("t1")).toBe(true);
    expect(firstTelling("t1")).toBe(false);
    forgetFeatNews("t1");
    expect(firstTelling("t1")).toBe(true);
  });

  it("keeps only the latest tellings", () => {
    expect(firstTelling("old")).toBe(true);
    for (let at = 0; at < 40; at++) firstTelling(`game-${at}`);
    expect(firstTelling("game-39")).toBe(false);
    expect(firstTelling("old")).toBe(true);
  });
});
