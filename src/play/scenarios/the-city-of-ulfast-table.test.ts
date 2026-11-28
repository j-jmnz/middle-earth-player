// Rules: rr.engaged, rr.resources, rr.the-letter-x, rr.cannot (data/rules/entries.json); ledger lines 22037:A:3, 22038:A:1, 22042:A:1, 22050:B:1, 22051:B:1, 22052:B:1, 22053:B:1.
// What the table says of The City of Ulfast's pieces: City Guard's engagement cost now and whom it is considered engaged with (the Cost dial, the chip on the card, a mark on each seat, the preview), the resources on the stage (X), City Guard's damage against the cap of stage B,
// and Guarded Archway's threat lock. The engine decided each number; nothing here changes one.
import { describe, expect, it } from "vitest";

import { idOf, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";
import { cardEffects } from "../cards/card-effects.ts";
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

const costOf = (layout: Layout) => dialsOf(layout).find((dial) => dial.id === "cost");

describe("the Cost dial (22037:A:3, 22051:B:1)", () => {
  it("says City Guard's engagement cost now, the printed 45 less 5 for each resource on the stage, and never warns", () => {
    const cost = costOf({ stage: "22051", timeCounters: 2, threat: [36, 0], staging: [GUARD] });
    expect(cost).toMatchObject({ id: "cost", testID: "ulfast-cost", label: "Cost", value: 35, limitWords: "A threat of 35 or more engages City Guard" });
    expect(cost?.warn).toBeUndefined();
    expect(dialProps(cost!).elimination).toBe(false);
    expect(cost?.note).toContain("City Guard is considered engaged with you");
    expect(cost?.note).toContain("The stage holds 2 resources, each taking 5 off, and X is 3");
  });

  it("follows the cards that change the cost: Extra Vigil's -10 and Cat and Mouse's -10", () => {
    const cost = costOf({ stage: "22051", timeCounters: 1, staging: [GUARD], play: [], attached: [{ code: "22045", to: GUARD }] });
    expect(cost?.value).toBe(30);
  });

  it("says it is engaged with no player while every threat is below the cost", () => {
    const cost = costOf({ stage: "22050", threat: [20, 0], staging: [GUARD] });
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
    expect(dials.map((dial) => dial.id)).toEqual(["damage", "cost"]);
    expect(dials[0]).toMatchObject({ testID: "ulfast-damage", label: "Guard dmg", value: 8, limit: 15, goal: true, limitWords: "Stage B stops City Guard at 15 damage" });
    expect(dials[0]?.warn).toBeUndefined();
  });

  it("has no Damage dial on a stage A, where nothing caps the damage", () => {
    expect(dialsOf({ stage: "22052", side: "A", staging: [GUARD] }).map((dial) => dial.id)).not.toContain("damage");
  });
});

describe("the seat marks (22037:A:3)", () => {
  it("marks each seat: engaged, or the threat still to gain, with the count kept after the seat's name", () => {
    const made = built({ stage: "22051", seats: 2, timeCounters: 2, threat: [36, 28], staging: [GUARD] });
    const marks = seatMarks(made.state, made.ctx);
    expect(marks.map((mark) => [mark.seat, mark.label])).toEqual([[0, "P1 · In"], [1, "P2 · Out"]]);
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
    expect(ulfastDetail(made.state, made.ctx, id)).toBe("Engagement cost 35 now (45 printed, -10 Trying to Blend In). X is 3. It is considered engaged with Player 1, so it stays in the staging area and attacks Player 1 in the combat phase.");
  });
});

describe("the words agree with the seats and name every card that changes the cost", () => {
  it("says \"you\" solo and \"Player 1 is\" two-handed, with the verb and pronoun of the seat", () => {
    const solo = costOf({ stage: "22051", seats: 1, timeCounters: 2, threat: [60, 0], staging: [GUARD, ARCHWAY] });
    expect(solo?.note).toContain("City Guard is considered engaged with you: it attacks you in the combat phase, and only you declare attackers against it. Guarded Archway bars you from reducing your threat.");
    const pair = costOf({ stage: "22051", seats: 2, timeCounters: 2, threat: [60, 10], staging: [GUARD, ARCHWAY] });
    expect(pair?.note).toContain("engaged with Player 1: it attacks Player 1 in the combat phase, and only Player 1 declares attackers against it. Guarded Archway bars Player 1 from reducing their threat.");
    const both = costOf({ stage: "22051", seats: 2, timeCounters: 2, threat: [60, 60], staging: [GUARD] });
    expect(both?.note).toContain("engaged with Player 1 and Player 2: it attacks them in the combat phase, and only Player 1 and Player 2 declare attackers against it.");
    const made = built({ stage: "22051", seats: 2, timeCounters: 2, threat: [36, 28], staging: [GUARD] });
    expect(seatMarks(made.state, made.ctx).map((mark) => mark.note)).toEqual(["Player 1 is considered engaged with City Guard: threat 36, engagement cost 35.", "Player 2 is not engaged with City Guard: threat 28, engagement cost 35, 7 more to reach it."]);
  });

  it("names Crowded Market's +20 and the stage's resources in the note and in the preview", () => {
    const made = built({ stage: "22051", seats: 1, timeCounters: 2, threat: [70, 0], staging: [GUARD], active: "22043" });
    const [cost] = scenarioDials(made.state, made.ctx, (code) => made.cards.get(code)?.name ?? code).filter((dial) => dial.id === "cost");
    expect(cost?.value).toBe(55);
    expect(cost?.note).toContain("(45 printed, -10 Trying to Blend In, +20 Crowded Market)");
    expect(ulfastDetail(made.state, made.ctx, idOf(made.state, GUARD))).toContain("Engagement cost 55 now (45 printed, -10 Trying to Blend In, +20 Crowded Market). X is 3.");
  });

  it("says no lock while no player is engaged, and that the cost cannot go below 0", () => {
    const none = costOf({ stage: "22051", threat: [10, 0], staging: [GUARD, ARCHWAY] });
    expect(none?.note).not.toContain("Guarded Archway bars");
    const floor = costOf({ stage: "22051", threat: [0, 0], timeCounters: 12, staging: [GUARD] });
    expect(floor).toMatchObject({ value: 0 });
    expect(floor?.note).toContain("It cannot go below 0.");
  });

  it("says Engaged · All on the card when both players are engaged, the seats in the reader's words", () => {
    const made = built({ stage: "22051", seats: 2, timeCounters: 2, threat: [60, 60], staging: [GUARD] });
    expect(consideredChip(made.state, idOf(made.state, GUARD))).toEqual({ chip: "Engaged · All", speech: "Considered engaged with Player 1 and Player 2" });
  });

  it("labels a seat that is not engaged \"Out\", never a number a threat badge could be", () => {
    const made = built({ stage: "22051", seats: 2, timeCounters: 2, threat: [36, 28], staging: [GUARD] });
    expect(seatMarks(made.state, made.ctx).map((mark) => mark.label)).toEqual(["P1 · In", "P2 · Out"]);
    const solo = built({ stage: "22051", seats: 1, timeCounters: 2, threat: [10, 0], staging: [GUARD] });
    expect(seatMarks(solo.state, solo.ctx).map((mark) => mark.label)).toEqual(["Guard Out"]);
  });
});

describe("City Guard's Cannot be engaged badge (22037:A:3)", () => {
  const flagsOf = (threat: [number, number]) => {
    const made = built({ stage: "22051", seats: 2, timeCounters: 2, threat, staging: [GUARD] });
    return cardEffects(made.state, made.ctx, idOf(made.state, GUARD)).flags.map((flag) => flag.flag);
  };
  it("is hidden while City Guard is considered engaged with a player, and shows when nobody is engaged", () => {
    expect(flagsOf([36, 28])).not.toContain("cannotBeEngaged");
    expect(flagsOf([10, 10])).toContain("cannotBeEngaged");
  });
});

describe("Guarded Archway's lock (22042:A:1)", () => {
  it("is said in the Cost dial's note while Archway is in the staging area", () => {
    const cost = costOf({ stage: "22051", threat: [60, 0], staging: [GUARD, ARCHWAY] });
    expect(cost?.note).toContain("Guarded Archway bars you from reducing your threat");
    const free = costOf({ stage: "22051", threat: [60, 0], staging: [GUARD] });
    expect(free?.note).not.toContain("Guarded Archway");
  });
});

describe("the asks and the moments", () => {
  it("keeps one entry for each Pick and Choose, each a record's own", () => {
    expect(Object.keys(ASKS).every((key) => /^2104|^2203|^2204|^2205/.test(key))).toBe(true);
  });

  it("builds each shot moment with the dial or mark it names", () => {
    for (const moment of screens) {
      const made = tableFromLayout(ID, moment.layout);
      expect(scenarioDials(made.state, made.ctx, (code) => made.cards.get(code)?.name ?? code).length, moment.name).toBeGreaterThan(0);
    }
  });
});
