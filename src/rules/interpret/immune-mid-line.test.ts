import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { playerCardEffectCanChoose } from "../core/keywords.ts";
import { idOf, resolveRecords, tableFromLayout } from "../../../test/harness/scene-kit.ts";

// Rules: rr.immune, mec109.immune-to-player-card-effects (data/rules/entries.json); ledger lines 500009:A:1 and 50814:A:1, which print "Immune to player card effects" in the middle of a line, so data/cards has no `immune` keyword and the records give it.
const CASES = [
  { code: "500009", scenario: "the-scouring-of-the-shire", stage: "500002" },
  { code: "50814", scenario: "the-siege-of-annuminas", stage: "50805" },
];
// Northern Tracker (each location in the staging area) and Lórien Guide (the active location) place progress without a choice of the location.
const NORTHERN_TRACKER = "01045";
const LORIEN_GUIDE = "01044";
// Old Forest Road, a location with no immunity: the control that the effect does place progress.
const ROAD = "01099";

describe.each(CASES)("$code is immune to player card effects", ({ code, scenario, stage }) => {
  const table = (where: "staging" | "active", location: string = code) =>
    tableFromLayout(scenario, { stage, phase: "Quest", play: [NORTHERN_TRACKER, LORIEN_GUIDE], ...(where === "staging" ? { staging: [location] } : { active: location }) }, { effects: EFFECTS, extra: [NORTHERN_TRACKER, LORIEN_GUIDE, ROAD] });

  it("a player card effect cannot choose it", () => {
    const made = table("staging");
    expect(playerCardEffectCanChoose(made.cards.get(code)!, made.state, idOf(made.state, code), made.cards.get(NORTHERN_TRACKER))).toBe(false);
  });

  it.each([
    ["staging", NORTHERN_TRACKER],
    ["active", LORIEN_GUIDE],
  ] as const)("a player card's progress leaves it as it is (%s)", (where, source) => {
    const placed = (location: string) => {
      const made = table(where, location);
      const done = resolveRecords(made.state, made.ctx, source, "response", idOf(made.state, source));
      return done.state.cards[idOf(made.state, location)]?.progress;
    };
    expect([placed(code), placed(ROAD)]).toEqual([0, 1]);
  });
});
