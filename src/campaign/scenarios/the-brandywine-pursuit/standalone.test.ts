// Rules: rr.setup, alep.river-deck (data/rules/entries.json); ledger line 310108:A:1 (docs/scenarios/fell-summer/the-brandywine-pursuit.md).
// What is The Brandywine Pursuit's own in the standalone game. Its Setup is the golden suite's opening check (golden.test.ts); the cycle checks (a part of its cycle, no campaign card, playable, scored and recorded as a
// standalone run with nothing earned, the loss reasons) are the golden suite's too (test/harness/golden-suite.ts, standalone: true).
import { describe, expect, it } from "vitest";

import { loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";

describe("The Brandywine Pursuit in the fell-summer cycle", () => {
  it("has no Nightmare deck", () => {
    expect(loadAnyScenario("the-brandywine-pursuit").nightmare).toBeUndefined();
  });
});
