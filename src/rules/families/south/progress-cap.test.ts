// Rules: rr.when, rr.in-play-and-out-of-play (data/rules/entries.json); ledger line 903501:A:2.
// "Reduce that amount to 1": a placement of progress on a location in the staging area is at most the cap the location holds.
import { describe, expect, it } from "vitest";

import { idOf, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { reducedProgress } from "./locations.ts";

const table = (layout: Layout) => tableFromLayout("celebrimbors-secret", layout);
const FOUNDATION = "08132";
const CITY = "08133";

describe("reducedProgress with the progressPlacementCap flag", () => {
  it("cuts a placement of 3 to 1 on a staged location while the setup card is in play, and leaves 0 and 1 as they are", () => {
    const t = table({ nightmare: "903501", staging: [FOUNDATION] });
    const id = idOf(t.state, FOUNDATION);
    expect([0, 1, 3, 9].map((amount) => reducedProgress(t.state, id, amount))).toEqual([0, 1, 1, 1]);
  });

  it("cuts nothing without the setup card, and nothing on the active location", () => {
    const free = table({ staging: [FOUNDATION] });
    expect(reducedProgress(free.state, idOf(free.state, FOUNDATION), 3)).toBe(3);
    const active = table({ nightmare: "903501", active: CITY });
    expect(reducedProgress(active.state, idOf(active.state, CITY), 3)).toBe(3);
  });
});
