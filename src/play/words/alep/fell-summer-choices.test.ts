// Rules: alep.attribute-tokens (data/rules/entries.json); ledger lines 308005:A:2, 308007:A:2.
// The words of the branches of Chariot Racer and Blue Staff, read from their records.
import { describe, expect, it } from "vitest";

import type { Instruction } from "../../../catalog/boundary.ts";
import { RECORDS } from "../../../effects/authored/pool/SNiB.ts";
import { fellSummerBranchDetail, fellSummerBranchWords } from "./fell-summer-choices.ts";

type ChooseInstruction = Extract<Instruction, { verb: "Choose" }>;
const chooseOf = (id: string): ChooseInstruction => {
  const choose = RECORDS.find((record) => record.id === id)?.instructions.find((instruction): instruction is ChooseInstruction => instruction.verb === "Choose");
  if (!choose) throw new Error(`no Choose in ${id}`);
  return choose;
};

describe("308005:A:2 the Chariot Racer's token", () => {
  it("names the attribute and the card", () => {
    const choose = chooseOf("308005:action:1");
    expect(fellSummerBranchWords(choose, "willpower", "Chariot Racer")).toBe("Place 1 Willpower token on Chariot Racer");
    expect(fellSummerBranchWords(choose, "defense", null)).toBe("Place 1 Defense token on this card");
  });
});

describe("308007:A:2 Blue Staff's three branches", () => {
  it("words the search, the threat cut and the resource", () => {
    const choose = chooseOf("308007:action:1");
    expect(fellSummerBranchWords(choose, "search", null)).toBe("Search the top 10 cards of your deck for a side quest or Spell card");
    expect(fellSummerBranchDetail(choose, "search")).toBe("Add the card you choose to your hand, then shuffle your deck.");
    expect(fellSummerBranchWords(choose, "threat", null)).toBe("Cut the threat from a failed quest by 3");
    expect(fellSummerBranchWords(choose, "resource", null)).toBe("Add 1 resource to the attached hero's pool");
  });

  it("words no other Choose: a branch with the same verb but other options is left to the table's words", () => {
    const other: ChooseInstruction = { verb: "Choose", who: "actor", options: [{ id: "give", instructions: [{ verb: "AddResources", amount: 1, to: "host" }] }, { id: "keep", instructions: [] }] };
    expect(fellSummerBranchWords(other, "give", null)).toBeNull();
  });
});
