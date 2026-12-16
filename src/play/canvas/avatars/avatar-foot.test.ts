import { describe, expect, it } from "vitest";

import type { AvatarStats } from "../../cards/avatar/avatar-stats.ts";
import { footOf } from "./avatar-foot.ts";

// Issue #598: a hero picked to pay shows what its pool keeps, with the pool before struck through, as the Cards look shows "-1" on the card.
const stub = (fields: Partial<AvatarStats>): AvatarStats => ({ resources: null, engagementCost: null, progress: null, questPointsTotal: null, ...fields }) as AvatarStats;

describe("the foot badge", () => {
  it("shows a hero's resources when nothing is picked", () => {
    expect(footOf(stub({ resources: 2 }), 0, null)).toEqual({ token: "resource", text: "2", was: null });
    expect(footOf(stub({ resources: 0 }), 0, "pay")).toEqual({ token: "resource", text: "0", was: null });
  });

  it("counts down while a payment takes from the hero", () => {
    expect(footOf(stub({ resources: 3 }), 1, "pay")).toEqual({ token: "resource", text: "2", was: "3" });
    expect(footOf(stub({ resources: 2 }), 2, "pay")).toEqual({ token: "resource", text: "0", was: "2" });
  });

  it("does not count down for archery damage or a plain pick", () => {
    expect(footOf(stub({ resources: 2 }), 1, "damage")).toEqual({ token: "resource", text: "2", was: null });
    expect(footOf(stub({ resources: 2 }), 1, null)).toEqual({ token: "resource", text: "2", was: null });
  });

  it("shows an enemy's engagement cost and a location's progress", () => {
    expect(footOf(stub({ engagementCost: { printed: 30, current: 28 } }), 0, null)).toEqual({ token: "engagementCost", text: "28", was: null });
    expect(footOf(stub({ progress: 1, questPointsTotal: 4 }), 0, null)).toEqual({ token: "progress", text: "1/4", was: null });
    expect(footOf(stub({}), 0, null)).toBeNull();
  });
});
