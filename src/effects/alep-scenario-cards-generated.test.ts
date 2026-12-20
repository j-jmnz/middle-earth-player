import { describe, expect, it } from "vitest";

import { loadLedger, printedLine } from "../../scripts/data/printed/ledger.ts";
import { EFFECTS } from "./index.ts";

// The templates write a record for thirteen lines of The Hobbit's and The Mirror of Galadriel's cards (and the boon of the second Mirror set) at build time (src/effects/generated/alep-standalone-scenarios.ts);
// the other lines of those cards are open (src/effects/open-lines.ts) until their scenarios are built (docs/scenarios/alep-standalone-scenarios.md, Data). Each generated record is checked against the
// scan-read line it names.
const ledger = loadLedger();
const effectOf = (id: string) => EFFECTS.find((effect) => effect.id === id);

describe("the generated records of The Hobbit's and The Mirror of Galadriel's cards", () => {
  it.each([
    ["503003:whenRevealed:2", "503003:B:1", /^When Revealed: Add Treetops to the staging area\.$/, [{ verb: "AddSetAsideToStaging", code: "503042" }]],
    ["503026:whenRevealed:1", "503026:A:1", /^When Revealed: Add Tom, Bert, and William to the staging area\.$/, [{ verb: "AddSetAsideToStaging", code: "503027" }]],
    ["503029:shadow:1", "503029:A:4", /^Shadow: Attacking enemy gets \+1 Attack\.$/, [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker" }]],
    ["503045:shadow:1", "503045:A:3", /^Shadow: Attacking enemy gets \+1 Attack\.$/, [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker" }]],
    ["503061:constant:1", "503061:A:2", /^Cannot have attachments\.$/, [{ verb: "ModifyStat", stat: "cannotHaveAttachments", amount: 1, until: "whileSourceInPlay" }]],
    ["505011:constant:1", "505011:A:1", /^Attach to a hero\.$/, [{ verb: "AttachesTo", host: { kind: "hero" } }]],
    ["505015:constant:1", "505015:A:1", /^Attach to a hero\.$/, [{ verb: "AttachesTo", host: { kind: "hero" } }]],
    ["505018:constant:1", "505018:A:1", /^Attach to a hero\.$/, [{ verb: "AttachesTo", host: { kind: "hero" } }]],
    ["506064:constant:1", "506064:A:1", /^Attach to a hero\.$/, [{ verb: "AttachesTo", host: { kind: "hero" } }]],
  ])("%s does what the printed line %s says", (id, line, text, instructions) => {
    expect(printedLine(ledger, line)).toMatch(text);
    expect(effectOf(id)?.lines).toEqual([line]);
    expect(effectOf(id)?.instructions).toEqual(instructions);
  });

  it.each([
    ["503007:triggered:1", "503007:A:3", "If Bilbo Baggins leaves play, the players lose the game."],
    ["505044:triggered:1", "505044:A:4", "If The One Ring leaves play, the players lose the game."],
  ])("%s loses the game when its own card leaves play, as the printed line %s says", (id, line, text) => {
    expect(printedLine(ledger, line)).toBe(text);
    expect(effectOf(id)?.lines).toEqual([line]);
    expect(effectOf(id)?.trigger).toBe("leftPlay");
    expect(effectOf(id)?.subject).toBe("self");
    expect(effectOf(id)?.instructions).toEqual([{ verb: "LoseGame" }]);
  });

  it("505010:constant:1 refuses a second copy on the same hero (limitPerHost), as the printed line 505010:A:1 says", () => {
    expect(printedLine(ledger, "505010:A:1")).toBe("Attach to a hero. Limit 1 per hero.");
    expect(effectOf("505010:constant:1")?.lines).toEqual(["505010:A:1"]);
    expect(effectOf("505010:constant:1")?.instructions).toEqual([{ verb: "AttachesTo", host: { kind: "hero" }, limitPerHost: true }]);
  });

  it("505013:constant:1 refuses a second copy on the same hero (limitPerHost), as the printed line 505013:A:1 says", () => {
    expect(printedLine(ledger, "505013:A:1")).toBe("Attach to a hero. Limit 1 per hero.");
    expect(effectOf("505013:constant:1")?.lines).toEqual(["505013:A:1"]);
    expect(effectOf("505013:constant:1")?.instructions).toEqual([{ verb: "AttachesTo", host: { kind: "hero" }, limitPerHost: true }]);
  });
});
