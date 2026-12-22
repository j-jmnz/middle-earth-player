// Rules: docs/scenarios/fell-summer/strange-news-in-bree.md.
import { describe, expect, it } from "vitest";

import { loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";

// What is Strange News in Bree's own in the standalone game. The cycle checks (a part of its cycle, no campaign card, playable, scored and recorded as a standalone run with nothing earned, the loss reasons) are the golden suite's
// (test/harness/golden-suite.ts, standalone: true); its Setup is the golden suite's opening check (golden.test.ts).
describe("Strange News in Bree in the fell-summer cycle", () => {
  it("has no Nightmare deck", () => {
    expect(loadAnyScenario("strange-news-in-bree").nightmare).toBeUndefined();
  });
});
