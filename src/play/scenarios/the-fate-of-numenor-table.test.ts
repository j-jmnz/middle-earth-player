// Rules: dcce.uncharted, rr.modifiers, rr.gains (data/rules/entries.json). The Fate of Númenor Nightmare's table pieces (docs/scenarios/dream-chaser/the-fate-of-numenor.md, Table): no tracker, zone or held card. What the cards change is drawn as the stat chips the table
// draws for any modifier: Overgrown Steps' +1 Threat on each Lost Island in the staging area (904710:A:1) and the Undead bonuses of Desecrated Grounds (904707:A:1).
import { beforeAll, describe, expect, it } from "vitest";

import { loadPrinted } from "../../../test/harness/catalog.ts";
import { fateTable, idOf, loadFateWorld, type FateWorld } from "../../../test/scenarios/the-fate-of-numenor/scene.ts";
import { cardEffects } from "../cards/card-effects.ts";

let world: FateWorld;
beforeAll(async () => {
  world = await loadFateWorld();
  for (const [code, card] of await loadPrinted(["904707", "904710", "904703"])) world.cards.set(code, card);
});

const chip = (made: ReturnType<typeof fateTable>, code: string, stat: string) => cardEffects(made.state, made.ctx, idOf(made.state, code)).stats.find((badge) => badge.stat === stat);

describe("Overgrown Steps (904710:A:1)", () => {
  it("shows +1 Threat on each Lost Island in the staging area, and none on itself", () => {
    const made = fateTable(world, { staging: [{ code: "904703", face: "B" }, "904710"] });
    expect(chip(made, "904703", "threat")?.delta).toBe(1);
    expect(chip(made, "904710", "threat")).toBeUndefined();
  });
});

describe("Desecrated Grounds (904707:A:1)", () => {
  it("shows +1 Threat and +1 Attack on an Undead enemy, in the staging area", () => {
    const made = fateTable(world, { staging: ["undead", "904707"] });
    expect(chip(made, "undead", "threat")?.delta).toBe(1);
    expect(chip(made, "undead", "attack")?.delta).toBe(1);
  });
});
