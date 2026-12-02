// Rules: rr.shadow-effects, rr.when, rr.reveal, faq.lasting-effects (data/rules/entries.json); ledger lines 902703:A:2, 902708:A:1.
// The Nightmare cards of The Morgul Vale whose effect lasts until the end of the phase: each test plays the moment and then the end of the phase, and its title starts with the line it proves.
import { describe, expect } from "vitest";

import { attack, endPhase, resolve, rowProblems, stagingThreat, stat } from "../../../../test/harness/card-spec.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";

const ID = "the-morgul-vale";
const TOWER = "06147";

describe("902703:A:2 the lasting effect: until the end of the phase", () => {
  lineSpec("902703:A:2", "Shadow: the +3 Defense of the attacking enemy ends at the end of the combat phase, no longer counted in the next phase", (effects) => {
    const layout = {};
    const during = rowProblems(ID, { line: "902703:A:2", layout, act: [attack("f3", { shadow: "902703" })], expect: [stat("f3", "defense", 4)] }, effects);
    expect(during).toEqual([]);
    const ended = rowProblems(ID, { line: "902703:A:2", layout, act: [attack("f3", { shadow: "902703" }), endPhase], expect: [stat("f3", "defense", 1)] }, effects);
    expect(ended).toEqual([]);
  });
});

describe("902708:A:1 the lasting effect: until the end of the phase", () => {
  lineSpec("902708:A:1", "When Revealed: the Threat added to the staging area ends at the end of the phase, and the progress token stays", (effects) => {
    const layout = { staging: [TOWER, "f3"] };
    const during = rowProblems(ID, { line: "902708:A:1", layout, act: [resolve("902708", "whenRevealed")], expect: [stagingThreat(4)] }, effects);
    expect(during).toEqual([]);
    const ended = rowProblems(ID, { line: "902708:A:1", layout, act: [resolve("902708", "whenRevealed"), endPhase], expect: [stagingThreat(3)] }, effects);
    expect(ended).toEqual([]);
  });
});
