// The new cards of a step (names.ts), on the real paths and the real cards.
import { describe, expect, it } from "vitest";

import { loadCards } from "../../../scripts/data/load-cards";
import { DATA_DIR } from "../../../scripts/data/paths";
import { progressionPath } from "../../campaign/progression/paths";
import { packsBefore } from "../../campaign/progression/pool";
import { newCardsOf } from "./names";

const rows = loadCards(DATA_DIR)
  .filter((card) => card.deckLegal)
  .map((card) => ({ packCode: card.printings[0]?.pack ?? "", packCodes: card.printings.map((printing) => printing.pack) }));

const choices = { sagas: true, fanMade: false };

function newAt(pathId: string, stepId: string): number {
  const path = progressionPath(pathId);
  const step = path.steps.find((one) => one.id === stepId);
  if (!step) throw new Error(`no step ${stepId}`);
  return newCardsOf(rows, step.packs, packsBefore(path, stepId, choices)).length;
}

describe("the new cards of a step", () => {
  it("are the cards printed in its packs and in none the pool held", () => {
    const printed = [{ packCode: "A", packCodes: ["A", "B"] }, { packCode: "B", packCodes: ["B"] }, { packCode: "C", packCodes: [] }];
    expect(newCardsOf(printed, ["B"], new Set())).toEqual([printed[0], printed[1]]);
    expect(newCardsOf(printed, ["B"], new Set(["A"]))).toEqual([printed[1]]);
    expect(newCardsOf(printed, ["C"], new Set(["A"]))).toEqual([printed[2]]);
    expect(newCardsOf(printed, [], new Set())).toEqual([]);
  });

  it("are, on the original path, the cards each step was the first to print", () => {
    const path = progressionPath("original");
    for (const step of path.steps.filter((one) => one.origin === undefined)) expect(newAt("original", step.id), step.id).toBe(rows.filter((row) => step.packs.includes(row.packCode)).length);
  });

  it("count a reprinted card on the repackaged path, where the player meets it for the first time", () => {
    // Every player card of the 2011 Core Set, which the Revised Core Set prints again.
    expect(newAt("repackaged", "revised-core-set")).toBe(rows.filter((row) => row.packCodes.includes("RevCore")).length);
    // The four Starter Decks print cards of older packs: the step adds them with the cycle's own.
    const cycle = rows.filter((row) => ["TLR", "TWoE", "EfMG", "AtE", "ToR", "TBoCD", "TDR"].includes(row.packCode)).length;
    expect(newAt("repackaged", "angmar-awakened")).toBeGreaterThan(cycle);
  });
});
