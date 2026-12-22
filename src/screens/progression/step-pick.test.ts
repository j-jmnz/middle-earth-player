// A step's new cards as a route parameter and as the pool's filter (step-pick.ts).
import { describe, expect, it } from "vitest";

import { stepParam, stepPick } from "./step-pick";

describe("the step a New cards button names", () => {
  it("comes back from the parameter with its name, its packs and what the pool held before it", () => {
    const pick = stepPick(stepParam("repackaged", "the-dark-of-mirkwood", true));
    expect(pick).toMatchObject({ kind: "step", name: "The Dark of Mirkwood" });
    expect([...(pick?.held ?? [])]).toEqual(["RevCore"]);
    const angmar = stepPick(stepParam("repackaged", "angmar-awakened", true));
    expect(angmar?.packs).toEqual(expect.arrayContaining(["DoD", "EoL", "DoG", "RoR", "TLR"]));
  });

  it("holds a Saga Expansion's packs only for a progression that has the sagas", () => {
    const held = (sagas: boolean) => stepPick(stepParam("repackaged", "dream-chaser", sagas))?.held;
    expect(held(true)?.has("TBR")).toBe(true);
    expect(held(false)?.has("TBR")).toBe(false);
  });

  it("is null for a parameter that names no step", () => {
    for (const param of [null, "", "Core", "original/gone/sagas"]) expect(stepPick(param)).toBeNull();
  });
});
