// Rules: alep.middle-earth-map, alep.exploring-middle-earth (data/rules/entries.json); ledger lines 501011:A:1, 501011:B:1 (docs/scenarios/alep-standalone-scenarios/the-nine-are-abroad.md, Table).
// What the table shows of The Nine are Abroad's Middle-earth Map: the Map dial (the most tokens on a region against the 3 that bring a Nazgûl) and its panel's grid of the ten regions with the group's mark, the tokens, the cards on each region and the regions the group may move to.
import { describe, expect, it } from "vitest";

import { idOf, legalIntents, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";
import { settle } from "../../rules/engine/machine.ts";
import { pushCardEffects } from "../../rules/interpret/effect-frames.ts";
import { sheetFor } from "../choice/sheets.ts";
import type { PickSheet } from "../choice/sheet-types.ts";
import { consideredChip, emptyEngagedWord } from "../readouts/haradrim/serpent.ts";
import { turnReference } from "../phases/reference.ts";
import { readoutFor } from "../readouts/readout.ts";

import { mapGrid, nineDials } from "../readouts/standalone-scenarios/nine.ts";
import { regionMoveCost, regionMoveNote, regionRowDetail } from "../readouts/standalone-scenarios/nine-words.ts";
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
    // The warning, the note and the limit are in the panel, not only said to a screen reader.
    expect(dial?.lists?.[0]).toEqual({ heading: "Warning", lines: [dial?.warn?.words] });
    expect(dial?.lists?.find((list) => list.heading === "Tokens on a region")?.lines[0]).toContain("Mirkwood holds 2");
    expect(dial?.foot).toContain("third resource token");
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
    expect(by("Mirkwood")?.marks.map((mark) => `${mark.kind} ${mark.text}`)).toEqual(["tokens 2", "near Near", "cards 1"]);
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
    expect(dial?.lists?.find((list) => list.heading === "Group")?.lines[0]).toContain("The group is on Eriador");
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

  it("says what a move costs in the readout and in a row's second line", () => {
    const fresh = table({ stage: "501011", phase: "Travel", regions: { current: ERIADOR, tokens: { [MIRKWOOD]: 2 }, at: { "501027": MIRKWOOD } }, staging: ["501027"] });
    const names = (id: string) => fresh.cards.get(fresh.state.cards[id]?.code ?? "")?.name ?? id;
    const mirkwood = Object.values(fresh.state.cards).find((card) => card.code === MIRKWOOD)?.id ?? "";
    expect(regionMoveCost(fresh.state)).toBe("This move is free");
    expect(regionRowDetail(fresh.state, mirkwood, names)).toBe("East of Eriador · 2 tokens · Johnny Goblin-fingers");
    const used = table({ stage: "501011", phase: "Travel", regions: { current: ERIADOR } });
    const usedState = { ...used.state, modifiers: [...used.state.modifiers, { instanceId: "table", sourceId: "table", stat: "regionMoved" as const, amount: 1, until: "endOfRound" as const }] };
    expect(regionMoveCost(usedState)).toBe("Removes 3 progress from the main quest");
    expect(regionRowDetail(usedState, mirkwood, names)).toContain("Removes 3 progress from the main quest");
    expect(regionMoveCost({ ...usedState, regions: usedState.regions ? { ...usedState.regions, easy: true } : undefined })).toBe("Removes 1 progress from the main quest");
  });
});

describe("the words of the map's questions", () => {
  it("501040:A:1 asks which River region the Anduin River goes on, in a sentence of its own", () => {
    const made = table({ stage: "501011", regions: { current: ERIADOR }, staging: ["501040"] });
    const effects = made.ctx.effects.filter((effect) => effect.cardCode === "501040" && effect.timing === "forced");
    const pushed = pushCardEffects(made.state, "forced", idOf(made.state, "501040"), 0, false, effects, made.ctx, []);
    const asked = settle({ ...pushed, window: null, mode: "stopped" }, made.ctx, []);
    const sheet = sheetFor(asked, made.ctx, legalIntents(asked, made.ctx), { card: (id) => made.cards.get(asked.cards[id]?.code ?? "")?.name ?? id, line: () => null }) as PickSheet;
    expect(sheet.title).toBe("Place The Anduin River on a River region");
    expect(sheet.note).toContain("choose a River region without a copy of it");
  });

  it("501011:A:1 reads a move on the map as its cost, with no threat before and after", () => {
    const made = table({ stage: "501011", phase: "Travel", regions: { current: ERIADOR } });
    const name = (id: string) => made.cards.get(made.state.cards[id]?.code ?? "")?.name ?? id;
    const sheet = sheetFor(made.state, made.ctx, legalIntents(made.state, made.ctx), { card: name, line: () => null });
    const readout = readoutFor(made.state, made.ctx, sheet, null, name);
    expect(readout).toEqual({ kind: "travel", stats: [], result: "This move is free" });
  });

  it("501014:B:1 says a Nazgûl on the current region is considered engaged with the player, and another scenario's staged enemy reads as before", () => {
    const made = table({ stage: "501012", regions: { current: ERIADOR, at: { "501018": ERIADOR } }, staging: ["501018"], attached: [{ code: "501014", to: "dh1", encounter: true, side: "B" }] });
    const name = (id: string) => made.cards.get(made.state.cards[id]?.code ?? "")?.name ?? id;
    expect(emptyEngagedWord(made.state, 0, name)).toBe("The First Rider is engaged with you");
    expect(consideredChip(made.state, idOf(made.state, "501018"))).not.toBeNull();
    // The same flag with no map laid (the Watcher in the Water's `engagedWithAll`) keeps the word it had.
    expect(emptyEngagedWord({ ...made.state, regions: undefined }, 0, name)).toBe("No enemy engaged");
  });

  it("501011:A:1 guides the Travel step as a move of the mark, not a travel to a location", () => {
    const made = table({ stage: "501011", phase: "Travel", regions: { current: ERIADOR } });
    const step = turnReference(made.state, () => null).flatMap((phase) => phase.steps).find((row) => row.id === "4.2");
    expect(step?.decision).toBe("Move the group's mark to a region next to it.");
    const plain = tableFromLayout("the-old-forest", { staging: ["f0"], phase: "Travel" });
    expect(turnReference(plain.state, () => null).flatMap((phase) => phase.steps).find((row) => row.id === "4.2")?.decision).toContain("Travel to a location");
  });
});
