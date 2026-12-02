// Rules: rr.setup, rr.winning-the-game (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";
import { isNightmarePlayable } from "../../playable.ts";

// What is Celebrimbor's Secret's own in the standalone game. The cycle checks (a part of its cycle, no campaign card, playable, scored and recorded as a standalone run with nothing earned, the loss reasons) are the golden suite's
// (test/harness/golden-suite.ts, standalone: true).
const celebrimbor = loadAnyScenario("celebrimbors-secret");

describe("Celebrimbor's Secret in the the-ring-maker cycle", () => {
  it("has a Nightmare deck whose setup card is 903501, offered on the briefing because every line of it has a record", () => {
    expect(celebrimbor.nightmare?.setupCard).toBe("903501");
    expect(isNightmarePlayable("celebrimbors-secret")).toBe(true);
  });
});
