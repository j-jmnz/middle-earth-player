// The judge on the Gold, Nightmare, Slayer, Kindred and Mithril feats (judge.ts): each earned by its device and not by one a hair short of it. No game is played.
import { describe, expect, it } from "vitest";

import { earnedIn } from "../../../test/harness/feats/cases.ts";
import { MISSING_FROM_CASES, REST_CASES, TRUE_SILVER } from "../../../test/harness/feats/cases-rest.ts";

describe("the Gold, Nightmare, Slayer, Kindred and Mithril feats", () => {
  it("have a pair of devices each, and so does every feat of the catalogue", () => {
    expect(MISSING_FROM_CASES).toEqual([]);
  });

  it.each([...REST_CASES, TRUE_SILVER])("$id is earned by its device and not by one a hair short of it", ({ id, yes, no }) => {
    expect(earnedIn(yes()), "earned").toContain(id);
    expect(earnedIn(no()), "not earned").not.toContain(id);
  });
});
