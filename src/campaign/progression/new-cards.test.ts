// The new cards of a step (newCardsOf), on the real paths and the real cards.
import { describe, expect, it } from "vitest";

import { loadCards } from "../../../scripts/data/load-cards";
import { DATA_DIR } from "../../../scripts/data/paths";
import { progressionPath } from "./paths";
import { newCardsOf, packsBefore } from "./pool.ts";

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
    // The cycle's own cards and every card of the four Starter Decks, less what the Revised Core Set and The Dark of Mirkwood gave.
    const cycle = progressionPath("original").steps.filter((step) => step.campaign === "angmar-awakened").flatMap((step) => step.packs);
    const packs = [...cycle, "DoD", "EoL", "DoG", "RoR"];
    expect(cycle).toHaveLength(7);
    const printed = rows.filter((row) => row.packCodes.some((pack) => packs.includes(pack)));
    expect(newAt("repackaged", "angmar-awakened")).toBe(printed.filter((row) => !row.packCodes.includes("RevCore")).length);
    for (const pack of packs) expect(printed.some((row) => row.packCodes.includes(pack)), pack).toBe(true);
  });
});
