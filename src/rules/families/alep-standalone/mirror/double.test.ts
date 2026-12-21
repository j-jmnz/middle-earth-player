import { describe, expect, it } from "vitest";

import type { Effect } from "../../../../catalog/boundary.ts";
import { cardMap, fixtureDefinition, hero } from "../../../core/test-fixture.ts";
import { definePrinted } from "../../../core/printed.ts";
import { runInstruction } from "../../../interpret/interpret.ts";
import { resolveAmount } from "../../../interpret/amounts.ts";
import { blankScenario, updateCard, type ScenarioState } from "../../../core/state.ts";
import { attachTo, moveCard, spawn } from "../../../core/zones.ts";
import { doubledAmount, printedNumbers } from "./double.ts";

// Rules: alep.faq-the-mirror-of-galadriel-the-one-ring (data/rules/entries.json); ledger line 505044:A:3.
// The One Ring: a numerical value in the hero's text box is read as double while the Ring is attached.

const ring = definePrinted({ code: "505044", name: "The One Ring", type: "objective" });
const stage = definePrinted({ code: "stage-1", name: "Stage", type: "quest", questPoints: 9 });
const cards = cardMap([hero("sam", "leadership", 8, 2), stage, ring]);
const effects: Effect[] = [
  { id: "sam:forced:1", cardCode: "sam", lines: ["sam:A:1"], timing: "forced", trigger: "revealed", instructions: [{ verb: "RaiseThreat", amount: 2 }, { verb: "Choose", who: "actor", options: [{ id: "a", instructions: [{ verb: "DrawCards", amount: 1 }] }] }] },
  { id: "sam:constant:1", cardCode: "sam", lines: ["sam:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "willpower", amount: 3, until: "whileSourceInPlay", target: "self" }] },
  { id: "pip:constant:1", cardCode: "pip", lines: ["pip:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "willpower", amount: 9, until: "whileSourceInPlay", target: "self" }] },
] as unknown as Effect[];
const ctx = { effects, cards };

function table(): { state: ScenarioState; sam: string; ring: string } {
  let state = blankScenario({ seatCount: 1, seed: 5, definition: fixtureDefinition(["stage-1"]) });
  const sam = spawn(state, "sam", { zone: "heroes", seat: 0 });
  state = spawn(sam.state, "stage-1", { zone: "questStage" }, "B").state;
  const onHero = spawn(state, "505044", { zone: "attached" });
  return { state: attachTo({ ...onHero.state, mirror: { modules: {} } }, onHero.id, sam.id), sam: sam.id, ring: onHero.id };
}

describe("The One Ring doubles a number in the hero's text (505044:A:3)", () => {
  it("lists the numbers the hero's own records print, each once, nested ones too", () => {
    expect(printedNumbers(effects, "sam")).toEqual([1, 2, 3]);
    expect(printedNumbers(effects, "pip")).toEqual([9]);
  });

  it("reads the chosen number of the hero's records as twice itself, and no other number or card", () => {
    const { state, sam, ring: ringId } = table();
    const doubled = runInstruction(state, { verb: "DoubleHeroValue", value: 3 }, { seat: 0, sourceId: ringId }, ctx, []);
    expect(doubledAmount(doubled, sam, 3)).toBe(6);
    expect(doubledAmount(doubled, sam, 2)).toBe(2);
    expect(doubledAmount(doubled, ringId, 3)).toBe(3);
    expect(resolveAmount(doubled, 3, { actor: 0, sourceId: sam }, ctx)).toBe(6);
    expect(resolveAmount(state, 3, { actor: 0, sourceId: sam }, ctx)).toBe(3);
  });

  it("reads the number as itself again once the Ring turns to side B or leaves the hero", () => {
    const { state, sam, ring: ringId } = table();
    const doubled = runInstruction(state, { verb: "DoubleHeroValue", value: 3 }, { seat: 0, sourceId: ringId }, ctx, []);
    expect(doubledAmount(updateCard(doubled, ringId, { face: "B" }), sam, 3)).toBe(3);
    expect(doubledAmount(moveCard(doubled, ringId, { zone: "encounterDiscard" }), sam, 3)).toBe(3);
  });
});
