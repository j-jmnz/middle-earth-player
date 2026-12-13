// Rules: rr.setup, alep.middle-earth-map, alep.exploring-middle-earth (data/rules/entries.json); ledger lines 501011:A:1, 501012:A:1.
import { describe, expect, it } from "vitest";

import { loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";

// What is The Nine are Abroad's own in the standalone game. The cycle checks (a part of its cycle, no campaign card, playable, scored and recorded as a standalone run with nothing earned, the loss reasons) are the golden suite's
// (test/harness/golden-suite.ts, standalone: true); its Setup is the golden suite's opening check (golden.test.ts).
describe("The Nine are Abroad in the alep-standalone-scenarios cycle", () => {
  it("has no Nightmare deck", () => {
    expect(loadAnyScenario("the-nine-are-abroad").nightmare).toBeUndefined();
  });
});
