// Rules: alep.faq-player-objectives (data/rules/entries.json); ledger lines 307021:A:1, 308011:A:1, 309050:A:1, 310084:A:1.
// The words of a player objective's opt-in question: each branch names its cost and its result, with the threat read from the table.
import { describe, expect, it } from "vitest";

import { RECORDS } from "../../../effects/authored/families/player-objectives.ts";
import { codes, fixtureDefinition } from "../../../rules/core/test-fixture.ts";
import { definePrinted } from "../../../rules/core/printed.ts";
import { reduce, startScenario } from "../../../rules/engine/reduce.ts";
import type { Instruction } from "../../../catalog/boundary.ts";
import { branchWords, type ChoiceNames } from "../choice.ts";
import { towerBranchDetail, towerBranchWords } from "./player-objectives.ts";

const filler = codes("f", 20);
const hero = (code: string, traits: string[]) => definePrinted({ code, name: code, type: "hero", sphere: "neutral", threat: 10, willpower: 1, attack: 1, defense: 1, health: 4, traits });
const NAMES: Record<string, string> = { "307021": "Keep It Secret", "308011": "Rods of the Five", "309050": "Tower of Orthanc", "310084": "Masters of the Forest" };
const cards = new Map([
  ...Object.keys(NAMES).map((code) => [code, definePrinted({ code, name: NAMES[code] ?? code, type: "player-objective" })] as const),
  ...filler.map((code) => [code, definePrinted({ code, name: code, type: "event", sphere: "neutral", cost: 0 })] as const),
  ["stage", definePrinted({ code: "stage", name: "Stage", type: "quest", questPoints: 5 })],
  ["istari", hero("istari", ["Istari"])],
  ["ranger", hero("ranger", ["Ranger"])],
  ["dwarf", hero("dwarf", ["Dwarf"])],
]);
const ctx = { effects: RECORDS, cards };

function asked(objective: string, heroes: readonly (readonly string[])[]) {
  const begun = startScenario(
    { seatCount: heroes.length as 1 | 2, seed: 5, threatModifier: 0, definition: fixtureDefinition(["stage"]), seats: heroes.map((own, index) => ({ heroes: own, deck: index === 0 ? [objective, ...filler] : filler })), encounterDeck: [], questDeck: ["stage"] },
    ctx,
  );
  let next = begun;
  for (let guard = 0; guard < 4 && next.window?.kind === "mulligan"; guard += 1) {
    const result = reduce(next, { type: "Keep" }, ctx);
    if (!result.ok) throw new Error(result.reason);
    next = result.state;
  }
  const objectiveId = Object.values(next.cards).find((card) => card.code === objective)?.id ?? "";
  const effect = RECORDS.find((record) => record.cardCode === objective);
  const each = effect?.instructions.find((instruction): instruction is Extract<Instruction, { verb: "ForEachPlayer" }> => instruction.verb === "ForEachPlayer");
  const choose = each?.instructions[0];
  if (choose?.verb !== "Choose") throw new Error("no Choose");
  const names: ChoiceNames = { card: (id) => NAMES[next.cards[id]?.code ?? ""] ?? id, code: (code) => NAMES[code] ?? code };
  const words = (option: string) => branchWords(choose, option, next, names, objectiveId, undefined, ctx);
  return { words, window: next.window };
}

describe("the words of the opt-in question", () => {
  it("307021:A:1 names the threat token and the stay-out branch", () => {
    const { words, window } = asked("307021", [["dwarf"]]);
    expect(window?.kind).toBe("choose");
    expect(words("optIn")).toBe("Place 1 threat token on Keep It Secret to opt in");
    expect(words("stayOut")).toBe("Stay out of Keep It Secret");
  });

  it("308011:A:1 names the threat it raises, read from the table (5 less the Istari heroes of all players)", () => {
    expect(asked("308011", [["dwarf"], ["dwarf"]]).words("optIn")).toBe("Raise your threat by 5 to opt in to Rods of the Five");
    expect(asked("308011", [["istari"], ["istari"]]).words("optIn")).toBe("Raise your threat by 3 to opt in to Rods of the Five");
  });

  it("310084:A:1 names 2 plus 2 for each hero without the traits", () => {
    expect(asked("310084", [["ranger", "dwarf"]]).words("optIn")).toBe("Raise your threat by 4 to opt in to Masters of the Forest");
  });

  it("309050:A:1 names its own card", () => {
    expect(asked("309050", [["dwarf"]]).words("optIn")).toBe("Raise your threat by 3 to opt in to Tower of Orthanc");
  });
});

describe("309050:B:1 the question put before a player card's Doomed", () => {
  const choose = RECORDS.find((record) => record.id === "309050:response:1");
  const asking = { verb: "Choose" as const, who: "actor" as const, options: [{ id: "shield", instructions: choose?.instructions ?? [] }, { id: "pass", instructions: [] }] };
  it("names each branch, and leaves any other Choose alone", () => {
    expect(towerBranchWords(asking as never, "shield", "Faramir")).toBe("Use Tower of Orthanc");
    expect(towerBranchDetail(asking as never, "shield", "Faramir")).toBe("All other players and the cards they control are immune to Faramir and its Doomed keyword.");
    expect(towerBranchDetail(asking as never, "pass", "Faramir")).toBeNull();
    expect(towerBranchWords(asking as never, "pass", "Faramir")).toBe("Do not use Tower of Orthanc");
    expect(towerBranchWords({ ...asking, options: [{ id: "shield", instructions: [] }, { id: "pass", instructions: [] }] } as never, "shield", null)).toBeNull();
  });
});
