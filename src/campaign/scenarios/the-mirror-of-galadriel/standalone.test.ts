// Rules: alep.the-mirror-of-galadriel-earning-a-boon, alep.the-mirror-of-galadriel-mirror-log (data/rules/entries.json); docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md.
import { describe, expect, it } from "vitest";

import { goldenState } from "../../../../test/harness/golden-state.ts";
import { loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";
import { prefillMirrorLogs } from "../../alep-standalone/mirror-log.ts";
import { mirrorLogOf } from "../../standalone.ts";

// What is The Mirror of Galadriel's own in the standalone game. The cycle checks (a part of its cycle, no campaign card, playable, scored and recorded as a standalone run with nothing earned, the loss reasons) are the golden suite's
// (test/harness/golden-suite.ts, standalone: true); its Setup is the golden suite's opening check and its module choice, stage flips and wave reveals are the golden checks (golden.test.ts).
describe("The Mirror of Galadriel in the alep-standalone-scenarios cycle", () => {
  it("has no Nightmare deck", () => {
    expect(loadAnyScenario("the-mirror-of-galadriel").nightmare).toBeUndefined();
  });

  it("keeps each player's earned boons with the result of the two-handed Sauron win, and the next briefing starts from them", () => {
    const state = goldenState("the-mirror-of-galadriel", "two-handed win: Sauron");
    const kept = mirrorLogOf(state).mirror;
    expect(kept?.villain).toBe("505043");
    expect(kept?.log).toHaveLength(2);
    for (const boons of kept?.log ?? []) expect(boons.length).toBeGreaterThan(0);
    // Each player's own log is what the briefing offers for Sauron, and none for Gandalf (a game against one Villain tells nothing of the other).
    const logs = prefillMirrorLogs([kept], 2);
    expect(logs.map((seat) => seat["505043"])).toEqual(kept?.log);
    expect(logs.map((seat) => seat["506072"])).toEqual([undefined, undefined]);
  });
});
