import { describe, expect, it } from "vitest";

import { cardMap, fixtureDefinition, hero } from "../../../core/test-fixture.ts";
import { definePrinted } from "../../../core/printed.ts";
import { blankScenario } from "../../../core/state.ts";
import { spawn } from "../../../core/zones.ts";
import { mirrorPick } from "./pick.ts";

// Rules: alep.turncoat-characters (data/rules/entries.json); ledger line 506087:B:3.
// The pick filter `turnedAlly`: an enemy that is a printed ally with turncoat.

const pal = definePrinted({ code: "pal", name: "Pal", type: "ally", sphere: "lore", cost: 1, willpower: 1, attack: 1, defense: 1, health: 2 });
const stage = definePrinted({ code: "stage-1", name: "Stage", type: "quest", questPoints: 9 });
const cards = cardMap([hero("sam", "leadership", 8, 2), pal, stage]);
const ctx = { effects: [], cards };

describe("turnedAlly (506087:B:3)", () => {
  it("holds for a turned printed ally and for no other card", () => {
    let state = blankScenario({ seatCount: 1, seed: 5, definition: fixtureDefinition(["stage-1"]) });
    const turned = spawn(state, "pal~turned", { zone: "staging" });
    const hero1 = spawn(turned.state, "sam~turned", { zone: "staging" });
    const plain = spawn(hero1.state, "pal", { zone: "staging" });
    state = plain.state;
    const spec = { type: "enemy" as const, control: "any" as const, turnedAlly: true as const };
    expect(mirrorPick(state, turned.id, spec, ctx)).toBe(true);
    expect(mirrorPick(state, hero1.id, spec, ctx)).toBe(false);
    expect(mirrorPick(state, plain.id, spec, ctx)).toBe(false);
  });
});
