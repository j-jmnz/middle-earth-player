// The judge on the Progression and Multiplayer feats (judge.ts): each earned by its device and not by one a hair short of it. No game is played.
import { describe, expect, it } from "vitest";

import { earnedIn, judged } from "../../../test/harness/feats/cases.ts";
import { TRUE_SILVER } from "../../../test/harness/feats/cases-rest.ts";
import { SECOND_CASES } from "../../../test/harness/feats/cases-second.ts";
import { FEATS } from "./catalogue.ts";

describe("the Progression and Multiplayer feats", () => {
  it.each(SECOND_CASES)("$id is earned by its device and not by one a hair short of it", ({ id, yes, no }) => {
    expect(earnedIn(yes()), "earned").toContain(id);
    expect(earnedIn(no()), "not earned").not.toContain(id);
  });

  it("are not asked for by True-silver, the last feat of the first set", () => {
    const { earned, progress } = judged(TRUE_SILVER.yes());
    expect(earned.map((one) => one.id)).toContain("true-silver");
    expect(earned.map((one) => one.id)).not.toContain("two-at-the-table");
    expect(progress.get("true-silver")?.need).toBe(FEATS.filter((feat) => feat.set === "first").length - 1);
  });
});
