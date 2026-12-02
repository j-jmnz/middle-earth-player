// Rules: rr.setup, rr.winning-the-game, rm.current-trial (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";
import { isNightmarePlayable } from "../../playable.ts";

// The scenario is the fifth of its cycle and has no campaign card, no boon or burden and nothing from the earlier parts, so there is nothing for a campaign test to carry on. Its wins and losses are the golden suite's (golden.test.ts); the cycle checks (a part of its cycle, no campaign card, playable, scored and recorded as a standalone run) are too (test/harness/golden-suite.ts, standalone: true).
const trials = loadAnyScenario("the-three-trials");

describe("The Three Trials in the the-ring-maker cycle", () => {
  it("has a Nightmare deck whose setup card is 903201, offered on the briefing because every line of it has a record", () => {
    expect(trials.nightmare?.setupCard).toBe("903201");
    expect(isNightmarePlayable("the-three-trials")).toBe(true);
  });
});
