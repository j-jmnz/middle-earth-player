// Rules: rr.cannot, rr.forced, rr.modifiers, rr.effects, hob.burgle (data/rules/entries.json).
import { describe, it } from "vitest";

import { attack, cardSpecs, flag, handCount, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for the Lonely Mountain Nightmare deck: one row for each record whose behaviour needs one game moment (a line id, the table by zone, one action, what must hold afterwards). The burgle lines, the stage 2B lock, the travel cost, the threat
// and the attacks are played in nightmare-lines.test.ts, each test titled with its line id. `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes.
const STAGES = ["132071", "132072", "132073", "132074"] as const;
const ROWS: readonly Row[] = [
  { line: "905901:A:3", name: "Smaug the Magnificent cannot take damage while no A Bare Patch is attached to him", layout: { stages: STAGES, nightmare: "905901", staging: ["132041"] }, act: [], expect: flag("132041", "cannotTakeDamage") },
  { line: "905901:A:3", name: "Smaug the Golden is not the card the line names", layout: { stages: STAGES, nightmare: "905901", staging: ["132041", "132040"] }, act: [], expect: [flag("132041", "cannotTakeDamage"), flag("132040", "cannotTakeDamage", false)] },
  { line: "905902:A:1", name: "Forced: when Erebor Bats attacks the defending player discards 1 card at random from his hand", layout: { stages: STAGES, engaged: ["905902"], hand: ["filler"], deck: ["f0", "f0", "f0"] }, act: attack("905902", { undefended: true }), expect: handCount(0) },
];

if (ROWS.length > 0) cardSpecs("the-lonely-mountain", ROWS);
else describe("the-lonely-mountain Nightmare card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
