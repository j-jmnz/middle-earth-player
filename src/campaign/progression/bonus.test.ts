import { describe, expect, it } from "vitest";

import mirkwoodPaths from "../../../data/campaigns/mirkwood-paths.json";
import { CORE_CAMPAIGN, coreCampaignStep } from "./bonus.ts";
import { progressOf } from "./judge.ts";
import { progressionPath } from "./paths.ts";
import { progression, run } from "./test-kit.ts";

const quests = mirkwoodPaths.scenarios;
const at = (path: string, start: string, wins: readonly string[]) => {
  const p = progression({ path, start });
  const runs = wins.map((scenarioId) => run(scenarioId, { tag: { id: "p1", step: quests.indexOf(scenarioId) < 3 ? "core-set" : "the-dark-of-mirkwood" }, packs: [["Core"]] }));
  return coreCampaignStep(progressOf(p, progressionPath(path), runs), quests);
};

describe("the campaign a progression offers as a bonus", () => {
  it("names the campaign of the Core Set's and The Dark of Mirkwood's quests", () => {
    expect(mirkwoodPaths.id).toBe(CORE_CAMPAIGN);
    const path = progressionPath("original");
    expect(path.steps.filter((step) => step.id === "core-set" || step.id === "the-dark-of-mirkwood").flatMap((step) => step.scenarios)).toEqual(quests);
  });

  it("offers the campaign only when the five quests are won in this progression", () => {
    for (const path of ["original", "original-mirkwood-nightmare"]) {
      expect(at(path, "core-set", quests.slice(0, 4))).toBeNull();
      expect(at(path, "core-set", quests)).toBe("the-dark-of-mirkwood");
    }
    // The wins of another progression, and an empty list of quests, offer nothing.
    const other = progression({ id: "p2", path: "original", start: "core-set" });
    const progress = progressOf(other, progressionPath("original"), quests.map((id) => run(id, { packs: [["Core"]] })));
    expect(coreCampaignStep(progress, quests)).toBeNull();
    expect(coreCampaignStep(progress, [])).toBeNull();
  });

  it("offers none when the progression began after the Core Set", () => {
    expect(at("original", "the-hunt-for-gollum", quests)).toBeNull();
  });
});
