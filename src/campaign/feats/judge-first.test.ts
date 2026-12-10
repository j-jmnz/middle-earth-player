// The judge on the Stone and Silver feats (judge.ts): each earned by its device and not by one a hair short of it. No game is played.
import { describe, expect, it } from "vitest";

import { earnedIn } from "../../../test/harness/feats/cases.ts";
import { STONE_AND_SILVER } from "../../../test/harness/feats/cases-first.ts";

describe("the Stone and Silver feats", () => {
  it.each(STONE_AND_SILVER)("$id is earned by its device and not by one a hair short", ({ id, yes, no }) => {
    expect(earnedIn(yes()), "earned").toContain(id);
    expect(earnedIn(no()), "not earned").not.toContain(id);
  });
});
