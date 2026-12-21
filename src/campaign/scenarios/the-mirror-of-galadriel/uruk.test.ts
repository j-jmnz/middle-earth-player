// Rules: rr.lasting-effects, alep.the-mirror-of-galadriel-retreat (data/rules/entries.json); docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md (The Mirror of Galadriel).
// The Action of Uruk-hai Commander, the Title of Uglúk (505039:B:1): the toughness it takes lasts to the end of the phase and no longer. A card-spec row plays each moment.
import { describe, expect, it } from "vitest";

import { endPhase, resolve, rowProblems, stat, progressOn, type Row } from "../../../../test/harness/card-spec.ts";
import { EFFECTS } from "../../../effects/index.ts";

const LAYOUT: Row["layout"] = { phase: "Quest", stage: "505007", side: "A", engaged: [{ code: "143023", seat: 0 }], attached: [{ code: "505039", to: "143023", encounter: true, side: "B" }] };
const problems = (row: Omit<Row, "line">): string[] => rowProblems("the-mirror-of-galadriel", { line: "505039:B:1", ...row }, EFFECTS);

describe("Uruk-hai Commander (505039:B:1)", () => {
  it("505039:B:1 the Action retreats X and takes X toughness from an enemy engaged with the player", () => {
    expect(problems({ layout: LAYOUT, act: resolve("505039", "action"), expect: [progressOn("505007", 1), stat("143023", "toughness", -1)] })).toEqual([]);
  });

  it("505039:B:1 the toughness it takes lasts to the end of the phase, and the next phase is back to the printed toughness", () => {
    expect(problems({ layout: LAYOUT, act: [resolve("505039", "action"), endPhase], expect: stat("143023", "toughness", 0) })).toEqual([]);
  });
});
