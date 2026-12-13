// Rules: alep.middle-earth-map, alep.exploring-middle-earth (data/rules/entries.json); ledger lines 501011:A:1, 501011:B:1 (docs/scenarios/alep-standalone-scenarios/the-nine-are-abroad.md, Table).
// What the table shows of The Nine are Abroad's Middle-earth Map: the Map dial (the most tokens on a region against the 3 that bring a Nazgûl) and its panel's grid of the ten regions with the group's mark, the tokens, the cards on each region and the regions the group may move to.
import { describe, expect, it } from "vitest";

import { tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";

import { mapGrid, nineDials } from "../readouts/standalone-scenarios/nine.ts";
import { regionMoveNote } from "../readouts/standalone-scenarios/nine-words.ts";
import { scenarioDials } from "../readouts/scenario-dials.ts";

const ID = "the-nine-are-abroad";
const ERIADOR = "501005";
const MIRKWOOD = "501006";
const table = (layout: Layout) => tableFromLayout(ID, layout);
const nameOfIn = (made: ReturnType<typeof table>) => (code: string) => made.cards.get(code)?.name ?? code;

describe("the Map dial", () => {
  it("501011:B:1 counts the most tokens on one region against the 3 that bring a Nazgûl and warns at 2", () => {
    const made = table({ stage: "501011", regions: { current: ERIADOR, tokens: { [ERIADOR]: 1, [MIRKWOOD]: 2 } } });
    const [dial] = nineDials(made.state, nameOfIn(made));
    expect(dial).toMatchObject({ id: "map", testID: "nine-map", value: 2, limit: 3, warms: true, warn: { level: "near" } });
    expect(dial?.warn?.words).toContain("Mirkwood");
    expect(dial?.note).toContain("Mirkwood holds 2 resource tokens");
  });

  it("shows no limit once the first stage is past, and holds 0 with no token", () => {
    const made = table({ stage: "501012", regions: { current: ERIADOR } });
    const [dial] = nineDials(made.state, nameOfIn(made));
    expect(dial?.value).toBe(0);
    expect(dial?.limit).toBeUndefined();
    expect(dial?.warn).toBeUndefined();
  });

  it("has no dial in another scenario", () => {
    expect(nineDials(tableFromLayout("the-old-forest", { staging: ["f0"] }).state, () => "")).toEqual([]);
  });
});

describe("the map's grid", () => {
  it("501011:A:1 lays the ten regions in 3 columns by 4 rows with two gaps, the group's mark, the tokens and the cards on a region", () => {
    const made = table({ stage: "501011", staging: ["501027"], regions: { current: ERIADOR, tokens: { [MIRKWOOD]: 2 }, at: { "501027": MIRKWOOD } } });
    const grid = mapGrid(made.state, nameOfIn(made));
    expect(grid?.cols).toBe(3);
    expect(grid?.cells).toHaveLength(12);
    expect(grid?.cells.filter((cell) => cell.gap)).toHaveLength(2);
    const by = (name: string) => grid?.cells.find((cell) => cell.name === name);
    expect(by("Eriador")?.marks.map((mark) => mark.kind)).toEqual(["here"]);
    expect(by("Mirkwood")?.marks.map((mark) => mark.text)).toEqual(["●2", "1 card"]);
    expect(by("Mirkwood")?.words).toContain("Johnny Goblin-fingers lies on it");
  });

  it("marks the regions the group may move to in the Travel phase only", () => {
    const layout: Layout = { stage: "501011", phase: "Travel", regions: { current: ERIADOR } };
    const kinds = (made: ReturnType<typeof table>) => mapGrid(made.state, nameOfIn(made))?.cells.filter((cell) => cell.marks.some((mark) => mark.kind === "reach")).map((cell) => cell.name).sort();
    expect(kinds(table(layout))).toEqual(["Arnor", "Enedwaith", "Harlindon", "Mirkwood"]);
    expect(kinds(table({ ...layout, phase: "Quest" }))).toEqual([]);
  });

  it("names the cards that lie between or beside regions in the panel's lists", () => {
    const made = table({ stage: "501011", staging: ["501016"], regions: { current: ERIADOR, between: { "501016": [ERIADOR, MIRKWOOD] } } });
    const [dial] = nineDials(made.state, nameOfIn(made));
    expect(dial?.lists?.find((list) => list.heading === "Between and beside")?.lines).toEqual(["Nameless Fear lies between Eriador and Mirkwood"]);
    expect(dial?.lists?.[0]?.lines[0]).toContain("The group is on Eriador");
  });

  it("is one of the scenario's dials", () => {
    const made = table({ stage: "501011", regions: { current: ERIADOR } });
    expect(scenarioDials(made.state, made.ctx, nameOfIn(made)).some((dial) => dial.testID === "nine-map")).toBe(true);
  });
});

describe("the Travel sheet", () => {
  it("says the group moves to a region and what the move costs", () => {
    const made = table({ stage: "501011", phase: "Travel", regions: { current: ERIADOR } });
    expect(regionMoveNote(made.state)).toContain("The first move of each round is free");
    expect(regionMoveNote(tableFromLayout("the-old-forest", { staging: ["f0"] }).state)).toBeNull();
  });
});
