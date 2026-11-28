// Rules: vom.the-circuit, vom.race-keyword, vom.racing-x-tests, rr.engaged (data/rules/entries.json); ledger lines 22064:A:1, 22064:A:2, 22065:A:1, 22065:A:2, 22066:A:3, 22072:A:1, 22075:B:1, 22075:B:2.
// What the table says of Challenge of the Wainriders' pieces: the Lead dial (where The Challengers and The Wainriders stand on the six stages), the Damage dial (on The Wainriders' stage against its quest points), the Need dial (the results the racing test needs now),
// a mark on each seat while Wainrider Champion is considered engaged, and the racing test's log line. The engine decided each number; nothing here changes one.
import { describe, expect, it } from "vitest";

import { legalIntents } from "../../rules/engine/reduce.ts";
import { settle } from "../../rules/engine/machine.ts";
import { idOf, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";
import { circuit, withProgress, table } from "../../../test/scenarios/challenge-of-the-wainriders/lines-kit.ts";
import { screens } from "../../../test/scenarios/challenge-of-the-wainriders/screens.ts";
import { captionOf } from "../chrome/top-bar-layout.ts";
import { dialProps } from "../readouts/dials.ts";
import { consideredChip } from "../readouts/haradrim/serpent.ts";
import { wainridersDetail } from "../readouts/mordor/wainriders.ts";
import { scenarioDials, seatMarks } from "../readouts/scenario-dials.ts";
import { sheetFor } from "../choice/sheets.ts";
import { ASKS } from "../words/asks/challenge-of-the-wainriders.ts";
import { raceTestLine, raceTestTitle } from "../words/scenarios/mordor/race-test.ts";

const ID = "challenge-of-the-wainriders";
const CHAMPION = "22066";
const built = (layout: Layout) => tableFromLayout(ID, { phase: "Quest", ...layout });
const dialsOf = (layout: Layout) => {
  const made = built(layout);
  return scenarioDials(made.state, made.ctx, (code) => made.cards.get(code)?.name ?? code);
};

describe("the Lead dial (22064:A:1, 22065:A:1)", () => {
  it("says how many stages The Challengers are ahead, against the 12 stages that win, and where each stands", () => {
    const [lead] = dialsOf({ stage: "22075", circuit: { challengers: 3, wainriders: 1 } });
    expect(lead).toMatchObject({ id: "lead", testID: "wainriders-lead", label: "Lead", value: 2, word: "+2", limit: 12, filled: 3, goal: true, limitWords: "12 stages done win the game" });
    expect(lead?.note).toContain("The Challengers are at stage 4 of 6, lap 1 of 2, with 3 of 12 stages done");
    expect(lead?.note).toContain("The Wainriders are at stage 2 of 6, lap 1 of 2, with 1 of 12 done");
    expect(lead?.note).toContain("2 stages ahead of The Wainriders: Aggressive Racer gains surge, and Veteran Wainrider gets +2 Threat and cannot leave the staging area");
    // The ring marks the end of the first lap and the panel gives both sides' stage and lap.
    expect(lead).toMatchObject({ notch: 6 });
    expect(lead?.lists).toEqual([
      { heading: "The Challengers", lines: ["Stage 4 of 6", "Lap 1 of 2", "3 of 12 stages done"] },
      { heading: "The Wainriders", lines: ["Stage 2 of 6", "Lap 1 of 2", "1 of 12 stages done"] },
    ]);
    expect(dialProps(lead!).notch).toBe(6);
    expect(lead?.warn).toBeUndefined();
  });

  it("says Level at the same stage, with the Champion engaged, and a minus while The Wainriders are ahead", () => {
    const [level] = dialsOf({ stage: "22075", circuit: { challengers: 2, wainriders: 2 } });
    expect(level).toMatchObject({ value: 0, word: "Level" });
    expect(level?.note).toContain("Wainrider Champion is considered engaged with you");
    const [pair] = dialsOf({ stage: "22075", seats: 2, circuit: { challengers: 2, wainriders: 2 } });
    expect(pair?.note).toContain("Wainrider Champion is considered engaged with each player");
    const [behind] = dialsOf({ stage: "22075", circuit: { challengers: 1, wainriders: 2 } });
    expect(behind).toMatchObject({ value: -1, word: "\u22121" });
    expect(behind?.note).toContain("The Wainriders are 1 stage ahead");
  });

  it("counts the second lap", () => {
    const [lead] = dialsOf({ stage: "22075", circuit: { challengers: 11, wainriders: 8 } });
    expect(lead?.note).toContain("The Challengers are at stage 6 of 6, lap 2 of 2, with 11 of 12 stages done");
  });

  it("is absent in a game with no circuit and in any other scenario", () => {
    expect(dialsOf({ stage: "22075" })).toEqual([]);
    const other = tableFromLayout("the-city-of-ulfast", { phase: "Quest", stage: "22050", staging: [] });
    expect(scenarioDials(other.state, other.ctx, (code) => code).map((dial) => dial.id)).not.toContain("lead");
  });
});

describe("the Damage dial (22064:A:2)", () => {
  it("counts the damage on The Wainriders' stage against its quest points, and warms toward moving on", () => {
    const dials = dialsOf({ stage: "22075", seats: 2, circuit: { challengers: 3, wainriders: 1, damage: 5 } });
    expect(dials.map((dial) => dial.id)).toEqual(["lead", "damage", "need"]);
    const damage = dials[1]!;
    expect(damage).toMatchObject({ testID: "wainriders-damage", label: "Damage", value: 5, warms: true });
    expect(damage.limit).toBe(8);
    expect(damage.limitWords).toBe("8 damage move The Wainriders on");
    expect(damage.note).toContain("First Sprint is The Wainriders' stage: 5 damage on it, 8 quest points");
    expect(dialProps(damage).elimination).toBe(true);
    expect(damage.warn).toBeUndefined();
  });

  it("warns that their last stage loses the game", () => {
    const damage = dialsOf({ stage: "22075", circuit: { challengers: 11, wainriders: 11, damage: 6 } })[1];
    expect(damage?.warn).toEqual({ level: "critical", words: "The Wainriders are on their last stage: going through it loses the game" });
  });
});

describe("the Need dial (22075:B:2, 22072:A:1)", () => {
  it("says the stat and result of the stage's racing test and the one result it needs", () => {
    const need = dialsOf({ stage: "22075", circuit: { challengers: 2, wainriders: 0 } }).find((dial) => dial.id === "need");
    expect(need).toMatchObject({ testID: "wainriders-need", label: "Need", short: "TURN", value: 1 });
    expect(need?.note).toContain("racing Willpower test needs 1 TURN result. WILD counts as STRAIGHT or TURN.");
    expect(need?.note).not.toContain("plus 0");
  });

  it("adds one for each Ravine Ledge in the staging area", () => {
    const need = dialsOf({ stage: "22075", circuit: { challengers: 2, wainriders: 0 }, staging: ["22072"] }).find((dial) => dial.id === "need");
    expect(need?.value).toBe(2);
    expect(need?.note).toContain("needs 2 TURN results: 1, plus 1 for Ravine Ledge in the staging area");
  });
});

describe("the seat marks and the Champion's card (22066:A:3)", () => {
  it("marks each seat while the Champion is considered engaged, at the same stage only", () => {
    const same = built({ stage: "22075", seats: 2, circuit: { challengers: 2, wainriders: 2 }, staging: [CHAMPION] });
    expect(seatMarks(same.state, same.ctx).map((mark) => [mark.seat, mark.label])).toEqual([[0, "P1 · In"], [1, "P2 · In"]]);
    // Each mark fits the caption whole.
    for (const mark of seatMarks(same.state, same.ctx)) expect(captionOf(mark.label)).toBe(mark.label);
    const apart = built({ stage: "22075", seats: 2, circuit: { challengers: 3, wainriders: 1 }, staging: [CHAMPION] });
    expect(seatMarks(apart.state, apart.ctx)).toEqual([]);
  });

  it("is one mark \"Champ In\" solo, and the card says whom it is engaged with", () => {
    const solo = built({ stage: "22075", seats: 1, circuit: { challengers: 2, wainriders: 2 }, staging: [CHAMPION] });
    expect(seatMarks(solo.state, solo.ctx).map((mark) => mark.label)).toEqual(["Champ In"]);
    expect(captionOf("Champ In")).toBe("Champ In");
    const id = idOf(solo.state, CHAMPION);
    expect(consideredChip(solo.state, id)).toBeTruthy();
    expect(wainridersDetail(solo.state, id)).toContain("Considered engaged with you");
    const apart = built({ stage: "22075", seats: 1, circuit: { challengers: 3, wainriders: 1 }, staging: [CHAMPION] });
    expect(wainridersDetail(apart.state, idOf(apart.state, CHAMPION))).toBeNull();
  });
});

describe("the racing test's log line (22075:B:2)", () => {
  const name = (id: string) => (id === "i1" ? "Aragorn" : id);
  const turn = { kind: "raceTest", seat: 0, characterId: "i1", stat: "willpower", result: "turn", x: 4, discardedIds: ["a", "b", "c", "d"], marked: 2, needed: 2, success: true } as const;
  it("says who exhausts which character, X, the marks counted against the results needed and the verdict", () => {
    expect(raceTestLine(turn, name, "Player 1")).toBe("Player 1 exhausts Aragorn (Willpower 4 = X): 2 of 4 discarded cards show TURN or WILD, 2 needed: passed");
    expect(raceTestLine(turn, name, null)).toBe("You exhaust Aragorn (Willpower 4 = X): 2 of 4 discarded cards show TURN or WILD, 2 needed: passed");
    expect(raceTestLine({ ...turn, characterId: null, stat: "defense", result: "straight", x: 0, discardedIds: [], marked: 0, needed: 1, success: false }, name, null)).toBe("No ready character to exhaust: the racing test fails");
  });

  it("names the stat in the group title", () => {
    expect([raceTestTitle("attack", true), raceTestTitle("defense", false)]).toEqual(["Racing Attack test passed", "Racing Defense test failed"]);
  });
});

describe("the racing test's sheet (22075:B:2)", () => {
  it("speaks to the chooser, leads with the need and shows the stat that is X on each row", () => {
    const made = table({ deck: ["22068", "22069"] });
    const asked = settle(withProgress(circuit(made), 6), made.ctx, []);
    const sheet = sheetFor(asked, made.ctx, legalIntents(asked, made.ctx), { card: (id) => made.cards.get(asked.cards[id]?.code ?? "")?.name ?? id, line: () => null });
    expect(sheet?.kind).toBe("pick");
    const pick = sheet?.kind === "pick" ? sheet : null;
    expect(pick?.note).toContain("Racing Defense test: 1 STRAIGHT needed (WILD counts). Exhaust 1 ready character you control; X is its Defense: the top X encounter cards are discarded.");
    expect(pick?.options.length).toBeGreaterThan(1);
    for (const option of pick?.options ?? []) expect(option.stats?.map((stat) => stat.word)).toEqual(["Defense"]);
  });
});

describe("the asks and the moments", () => {
  it("words only this scenario's own cards and the shared ones it deals", () => {
    expect(Object.keys(ASKS).every((key) => /^(2206|2207|2208|220730|21017|21019|21029)/.test(key))).toBe(true);
  });

  it("builds each shot moment with the dials it names", () => {
    for (const moment of screens) {
      const made = tableFromLayout(ID, moment.layout);
      expect(scenarioDials(made.state, made.ctx, (code) => made.cards.get(code)?.name ?? code).map((dial) => dial.id), moment.name).toContain("lead");
    }
  });
});
