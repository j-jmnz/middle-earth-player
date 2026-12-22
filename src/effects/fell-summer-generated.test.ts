import { describe, expect, it } from "vitest";

import { loadLedger, printedLine } from "../../scripts/data/printed/ledger.ts";
import { EFFECTS } from "./index.ts";

// The templates write a record for some lines of the Fell Summer cards at build time (src/effects/generated/fell-summer.ts); the other lines are open (src/effects/open-lines.ts) until their scenarios are
// built (docs/scenarios/fell-summer.md, Data). Each generated record is checked against the scan-read line it names.
const ledger = loadLedger();
const effectOf = (id: string) => EFFECTS.find((effect) => effect.id === id);

describe("the generated records of the Fell Summer cards", () => {
  it.each([
    ["307067:constant:1", "307067:A:1", "Cannot have player card attachments.", [{ verb: "ModifyStat", stat: "noPlayerAttachments", amount: 1, until: "whileSourceInPlay" }]],
    ["307068:constant:1", "307068:A:1", "Cannot have player card attachments.", [{ verb: "ModifyStat", stat: "noPlayerAttachments", amount: 1, until: "whileSourceInPlay" }]],
    ["307069:constant:1", "307069:A:1", "Cannot have player card attachments.", [{ verb: "ModifyStat", stat: "noPlayerAttachments", amount: 1, until: "whileSourceInPlay" }]],
    ["307070:constant:1", "307070:A:1", "Cannot have player card attachments.", [{ verb: "ModifyStat", stat: "noPlayerAttachments", amount: 1, until: "whileSourceInPlay" }]],
    ["307093:shadow:1", "307093:A:3", "Shadow: Attacking enemy gets +1 Attack.", [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker" }]],
    ["307100:constant:1", "307100:B:2", "The players cannot advance while Woody End is in play.", [{ verb: "Restrict", what: "advance" }]],
    ["309060:constant:1", "309060:B:1", "Cannot have attachments.", [{ verb: "ModifyStat", stat: "cannotHaveAttachments", amount: 1, until: "whileSourceInPlay" }]],
    ["309065:shadow:1", "309065:A:3", "Shadow: Return attacking enemy to the staging area after this attack.", [{ verb: "AfterAttack", instructions: [{ verb: "ReturnToStaging", target: { kind: "self" } }] }]],
  ])("%s does what the printed line %s says", (id, line, text, instructions) => {
    expect(printedLine(ledger, line)).toBe(text);
    expect(effectOf(id)?.lines).toEqual([line]);
    expect(effectOf(id)?.instructions).toEqual(instructions);
  });

  it.each([
    ["308020:triggered:1", "308020:B:3", "If Wolfsbane Jack leaves play, the players lose the game."],
    ["309052:triggered:1", "309052:A:3", "If Wolfsbane Jack leaves play, the players lose the game."],
    ["310086:triggered:1", "310086:A:2", "If Drogo Baggins leaves play, the players lose the game."],
    ["310086:triggered:2", "310086:B:3", "If Drogo Baggins leaves play, the players lose the game."],
  ])("%s loses the game when the card leaves play, as the printed line %s says", (id, line, text) => {
    expect(printedLine(ledger, line)).toBe(text);
    expect(effectOf(id)?.lines).toEqual([line]);
    expect(effectOf(id)?.trigger).toBe("leftPlay");
    expect(effectOf(id)?.instructions).toEqual([{ verb: "LoseGame" }]);
  });
});
