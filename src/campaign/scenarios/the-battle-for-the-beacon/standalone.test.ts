// Rules: rr.setup (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";

const beacon = loadAnyScenario("the-battle-for-the-beacon");

// What is The Battle for the Beacon's own in the standalone game. The cycle checks (a part of its cycle, no campaign card, playable, scored and recorded as a standalone run with nothing earned, the loss reasons) are the golden suite's
// (test/harness/golden-suite.ts, standalone: true).
describe("The Battle for the Beacon in the oaths-of-the-rohirrim cycle", () => {
  it("has no Nightmare deck, so no mode of the app deals one (the cycle has no Campaign Mode)", () => {
    expect(beacon.nightmare).toBeUndefined();
  });

  it("deals the Beacon, the side quest and an Enraged Dunlending for each player into the staging area, and sets Host of Rohan aside (300088:A:1)", () => {
    expect(beacon.cards.find((card) => card.code === "300059")).toMatchObject({ normal: 1, easy: 1, pile: "staging" });
    expect(beacon.cards.find((card) => card.code === "300070")).toMatchObject({ normal: 1, easy: 1, pile: "staging" });
    expect(beacon.cards.find((card) => card.code === "300061")).toMatchObject({ normal: 4, easy: 4, pile: "staging", perPlayer: 1 });
    expect(beacon.cards.find((card) => card.code === "300060")).toMatchObject({ pile: "setAside" });
  });

  it("makes one Surrounding Grassland the active location and leaves the others in the encounter deck (300088:A:1)", () => {
    const grassland = beacon.cards.filter((card) => card.code === "300065");
    expect(grassland.map((card) => card.pile).sort()).toEqual(["activeLocation", "encounter"]);
  });
});
