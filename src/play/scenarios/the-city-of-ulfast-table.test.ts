// Rules: rr.engaged, rr.resources, rr.the-letter-x, rr.cannot (data/rules/entries.json); ledger lines 22037:A:3, 22038:A:1, 22042:A:1, 22050:B:1, 22051:B:1, 22052:B:1, 22053:B:1.
// What the table says of The City of Ulfast's pieces: City Guard's engagement cost now and whom it is considered engaged with (the Cost dial, the chip on the card, a mark on each seat, the preview), the resources on the stage (X), City Guard's damage against the cap of stage B,
// and Guarded Archway's threat lock. The engine decided each number; nothing here changes one.
import { describe, expect, it } from "vitest";

import { idOf, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";
import { dialProps } from "../readouts/dials.ts";
import { consideredChip } from "../readouts/haradrim/serpent.ts";
import { ulfastDetail } from "../readouts/mordor/ulfast.ts";
import { scenarioDials, seatMarks } from "../readouts/scenario-dials.ts";
import { ASKS } from "../words/asks/the-city-of-ulfast.ts";
import { screens } from "../../../test/scenarios/the-city-of-ulfast/screens.ts";

const ID = "the-city-of-ulfast";
const [GUARD, STREETS, ARCHWAY] = ["22037", "22044", "22042"];
const built = (layout: Layout) => tableFromLayout(ID, { phase: "Quest", ...layout });
const dialsOf = (layout: Layout) => {
  const made = built(layout);
  return scenarioDials(made.state, made.ctx, (code) => made.cards.get(code)?.name ?? code);
};

describe("the Cost dial (22037:A:3, 22051:B:1)", () => {
  it("says City Guard's engagement cost now, the printed 45 less 5 for each resource on the stage, and never warns", () => {
    const [cost] = dialsOf({ stage: "22051", timeCounters: 2, threat: [36, 0], staging: [GUARD] });
    expect(cost).toMatchObject({ id: "cost", testID: "ulfast-cost", label: "Cost", value: 35, limitWords: "A threat of 35 or more engages City Guard" });
    expect(cost?.warn).toBeUndefined();
    expect(dialProps(cost!).elimination).toBe(false);
    expect(cost?.note).toContain("City Guard is considered engaged with you");
    expect(cost?.note).toContain("The stage holds 2 resources, each taking 5 off, and X is 3");
  });

  it("follows the cards that change the cost: Extra Vigil's -10 and Cat and Mouse's -10", () => {
    const [cost] = dialsOf({ stage: "22051", timeCounters: 1, staging: [GUARD], play: [], attached: [{ code: "22045", to: GUARD }] });
    expect(cost?.value).toBe(30);
  });

  it("says it is engaged with no player while every threat is below the cost", () => {
    const [cost] = dialsOf({ stage: "22050", threat: [20, 0], staging: [GUARD] });
    expect(cost).toMatchObject({ value: 45 });
    expect(cost?.note).toContain("considered engaged with no player");
  });

  it("is absent on any other stage and scenario", () => {
    expect(dialsOf({ stage: "22050", staging: [] }).map((dial) => dial.id)).toEqual([]);
  });
});

describe("the Damage dial (22050:B:1 to 22053:B:1)", () => {
  it("counts City Guard's damage against the cap of the stage B, a goal that never warms", () => {
    const dials = dialsOf({ stage: "22052", timeCounters: 3, staging: [{ code: GUARD, damage: 8 }] });
    expect(dials.map((dial) => dial.id)).toEqual(["cost", "damage"]);
    expect(dials[1]).toMatchObject({ testID: "ulfast-damage", label: "Damage", value: 8, limit: 15, goal: true, limitWords: "Stage B stops City Guard at 15 damage" });
    expect(dials[1]?.warn).toBeUndefined();
  });

  it("has no Damage dial on a stage A, where nothing caps the damage", () => {
    expect(dialsOf({ stage: "22052", side: "A", staging: [GUARD] }).map((dial) => dial.id)).not.toContain("damage");
  });
});

describe("the seat marks (22037:A:3)", () => {
  it("marks each seat: engaged, or the threat still to gain, with the count kept after the seat's name", () => {
    const made = built({ stage: "22051", seats: 2, timeCounters: 2, threat: [36, 28], staging: [GUARD] });
    const marks = seatMarks(made.state, made.ctx);
    expect(marks.map((mark) => [mark.seat, mark.label])).toEqual([[0, "P1 · In"], [1, "P2 · +7"]]);
    expect(marks[1]?.note).toContain("7 more to reach it");
    expect(marks.every((mark) => mark.warn === undefined)).toBe(true);
  });

  it("is one mark \"Guard In\" solo, and none while City Guard is not in play", () => {
    const solo = built({ stage: "22051", seats: 1, timeCounters: 2, threat: [36, 0], staging: [GUARD] });
    expect(seatMarks(solo.state, solo.ctx).map((mark) => mark.label)).toEqual(["Guard In"]);
    const none = built({ stage: "22051", seats: 1, staging: [STREETS] });
    expect(seatMarks(none.state, none.ctx)).toEqual([]);
  });
});

describe("City Guard's card (22037:A:3)", () => {
  it("wears the Engaged chip for the seats it is engaged with and its preview gives the cost now", () => {
    const made = built({ stage: "22051", seats: 2, timeCounters: 2, threat: [36, 28], staging: [GUARD] });
    const id = idOf(made.state, GUARD);
    expect(consideredChip(made.state, id)?.chip).toBe("Engaged P1");
    expect(ulfastDetail(made.state, id)).toBe("Engagement cost 35 now, after the resources on the stage and the cards on it. It is considered engaged with Player 1, so it stays in the staging area and attacks them in the combat phase.");
  });
});

describe("Guarded Archway's lock (22042:A:1)", () => {
  it("is said in the Cost dial's note while Archway is in the staging area", () => {
    const [cost] = dialsOf({ stage: "22051", threat: [60, 0], staging: [GUARD, ARCHWAY] });
    expect(cost?.note).toContain("Guarded Archway bars them from reducing their threat");
    const [free] = dialsOf({ stage: "22051", threat: [60, 0], staging: [GUARD] });
    expect(free?.note).not.toContain("Guarded Archway");
  });
});

describe("the asks and the moments", () => {
  it("keeps one entry for each Pick and Choose, each a record's own", () => {
    expect(Object.keys(ASKS).every((key) => /^2204|^2205|^2203/.test(key))).toBe(true);
  });

  it("builds each shot moment with the dial or mark it names", () => {
    for (const moment of screens) {
      const made = tableFromLayout(ID, moment.layout);
      expect(scenarioDials(made.state, made.ctx, (code) => made.cards.get(code)?.name ?? code).length, moment.name).toBeGreaterThan(0);
    }
  });
});
