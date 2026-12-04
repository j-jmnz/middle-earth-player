import { describe, expect, it } from "vitest";

import { formatSummary, groupOf, summarize } from "./test-cost-summary.ts";

describe("the test cost summary", () => {
  it("sorts files into the groups of the baseline table", () => {
    expect(groupOf("src/campaign/scenarios/a/golden.test.ts")).toBe("Golden games");
    expect(groupOf("src/campaign/starter/golden/x.test.ts")).toBe("Golden games");
    expect(groupOf("src/campaign/scenarios/a/spec.test.ts")).toBe("Scenario card tests");
    expect(groupOf("scripts/card-smoke/encounter-sweep-3.test.ts")).toBe("Encounter sweep");
    expect(groupOf("scripts/card-smoke/suite-2.test.ts")).toBe("Card smoke");
    expect(groupOf("src/play/a/b.test.ts")).toBe("src/play");
    expect(groupOf("src/campaign/fixtures.test.ts")).toBe("Fixtures");
    expect(groupOf("src/campaign/fixtures-standalone-3.test.ts")).toBe("Fixtures");
    expect(groupOf("src/campaign/nightmare-games.test.ts")).toBe("Nightmare games");
    expect(groupOf("src/campaign/nightmare-games-2.test.ts")).toBe("Nightmare games");
    expect(groupOf("src/rules/reduce.test.ts")).toBe("Everything else");
  });

  it("totals each group, shares the time and lists the slowest files", () => {
    const summary = summarize({ "src/rules/a.test.ts": 1000, "src/campaign/scenarios/a/golden.test.ts": 3000, "src/campaign/scenarios/b/golden.test.ts": 4000, "src/play/p.test.ts": 2000 }, 2);
    expect(summary.totalMs).toBe(10000);
    expect(summary.groups.map((g) => [g.name, g.ms, g.files, g.share])).toEqual([["Golden games", 7000, 2, 0.7], ["src/play", 2000, 1, 0.2], ["Everything else", 1000, 1, 0.1]]);
    expect(summary.slowest).toEqual([{ file: "src/campaign/scenarios/b/golden.test.ts", ms: 4000 }, { file: "src/campaign/scenarios/a/golden.test.ts", ms: 3000 }]);
  });

  it("prints the wall time, the groups and the files", () => {
    const lines = formatSummary(summarize({ "src/rules/a.test.ts": 1500 }), 2000);
    expect(lines[0]).toBe("wall time 2.0 s; 1 files, 1.5 CPU-seconds in all");
    expect(lines).toContain("Everything else | 1.5 | 1 | 100%");
    expect(lines).toContain("    1.5 s  src/rules/a.test.ts");
  });
});
