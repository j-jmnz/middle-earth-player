// Rules: rr.setup, alep.setup-secrets-of-the-old-forest (data/rules/entries.json).
// What is Secrets of the Old Forest's own in the standalone game. Its Setup is the golden suite's opening check (golden.test.ts); the cycle checks (a part of its cycle, no campaign card, playable, scored and recorded as a
// standalone run with nothing earned, the loss reasons) are the golden suite's too (test/harness/golden-suite.ts, standalone: true).
import { describe, expect, it } from "vitest";

import { loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";

describe("Secrets of the Old Forest in the fell-summer cycle", () => {
  it("has no Nightmare deck", () => {
    expect(loadAnyScenario("secrets-of-the-old-forest").nightmare).toBeUndefined();
  });
});
