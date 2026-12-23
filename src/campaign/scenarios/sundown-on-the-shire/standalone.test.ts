// Rules: rr.setup, alep.wolf-deck (data/rules/entries.json); ledger lines 307099:A:1, 307099:B:1 (docs/scenarios/fell-summer/sundown-on-the-shire.md).
// What is Sundown on the Shire's own in the standalone game. Its Setup is the golden suite's opening check (golden.test.ts); the cycle checks (a part of its cycle, no campaign card, playable, scored and recorded as a
// standalone run with nothing earned, the loss reasons) are the golden suite's too (test/harness/golden-suite.ts, standalone: true).
import { describe, expect, it } from "vitest";

import { loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";

describe("Sundown on the Shire in the fell-summer cycle", () => {
  it("has no Nightmare deck", () => {
    expect(loadAnyScenario("sundown-on-the-shire").nightmare).toBeUndefined();
  });
});
