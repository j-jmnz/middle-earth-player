// Rules: rr.victory, rr.search, rr.unique-cards, rr.modifiers, faq.victory-display (data/rules/entries.json). The Nightmare deck of Over the Misty Mountains Grim replaces The Great Goblin (131063) of the second deck by Nightmare The Great Goblin (905605): the records
// of the base scenario that name 131063 read the dealt card of the same title (twinCode, rules/families/nightmare/guards.ts; docs/scenarios/nightmare.md, Nightmare).
import { describe, expect, it } from "vitest";

import { cardSpecs, stat, zone, resolve, type Row } from "../../../../test/harness/card-spec.ts";
import { tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { restricted } from "../../../rules/interpret/restrictions.ts";

const SCENARIO = "over-the-misty-mountains-grim";
const SETUP = "905601";
const GREAT_GOBLIN = "905605";

const ROWS: readonly Row[] = [
  { line: "131028:A:1", name: "on Nightmare the search finds Nightmare The Great Goblin and adds it to the staging area", layout: { nightmare: SETUP, stage: "131028", side: "A", deck: ["f0"], setAside: [GREAT_GOBLIN, "131062"] }, act: resolve("131028", "whenRevealed"), expect: [zone(GREAT_GOBLIN, "staging")] },
  { line: "905606:A:1", name: "Goblin Prowler's engagement cost is 30 less while Nightmare The Great Goblin is in the victory display", layout: { nightmare: SETUP, staging: ["905606"], victory: [GREAT_GOBLIN] }, act: [], expect: [stat("905606", "engagementCost", 15)] },
];

cardSpecs(SCENARIO, ROWS);

describe("stage 3B of Over the Misty Mountains Grim on Nightmare", () => {
  it("131028:B:1: the stage cannot be defeated until Nightmare The Great Goblin lies in the victory display, and can then", () => {
    const without = tableFromLayout(SCENARIO, { nightmare: SETUP, stage: "131028", side: "B", staging: [GREAT_GOBLIN] });
    expect(restricted(without.state, without.ctx, "advance")).not.toEqual([]);
    const won = tableFromLayout(SCENARIO, { nightmare: SETUP, stage: "131028", side: "B", victory: [GREAT_GOBLIN] });
    expect(restricted(won.state, won.ctx, "advance")).toEqual([]);
  });
});
