// Rules: rr.cannot (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { FLAGS } from "./card-flags.ts";

describe("flag kinds", () => {
  it("draws only a flag that bars something as a struck-through cannot", () => {
    const kind = (flag: string) => FLAGS.find((entry) => entry.flag === flag)?.kind;
    expect(kind("cannotAttack")).toBe("cannot");
    expect(kind("cannotTakeDamage")).toBe("cannot");
    expect(kind("mustCommit")).toBe("must");
    // Facts about a card, not bars: Sahír's and Na'asiyah's shared resources (904802:B:1) and Elite Marauder's excess damage (904805:A:1).
    for (const flag of ["resourcesPooled", "pooledResources", "excessDamagesAflame"]) expect(kind(flag)).toBe("note");
  });
});
