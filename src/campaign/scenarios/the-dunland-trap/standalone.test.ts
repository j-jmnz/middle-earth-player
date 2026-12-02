// Rules: rr.setup, rr.winning-the-game, rr.engaged, rr.active-location, rm.time-x (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";
import { isNightmarePlayable } from "../../playable.ts";

// The scenario is the fourth of its cycle and has no campaign card, no boon or burden and nothing from the earlier parts, so there is nothing for a campaign test to carry on. Its wins and losses are the golden suite's (golden.test.ts); the cycle checks (a part of its cycle, no campaign card, playable, scored and recorded as a standalone run) are too (test/harness/golden-suite.ts, standalone: true).
const trap = loadAnyScenario("the-dunland-trap");

describe("The Dunland Trap in the the-ring-maker cycle", () => {
  it("has a Nightmare deck whose setup card is 903101, offered on the briefing because every line of it has a record", () => {
    expect(trap.nightmare?.setupCard).toBe("903101");
    expect(isNightmarePlayable("the-dunland-trap")).toBe(true);
  });
});
