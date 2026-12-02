// Rules: rr.shadow-effects, rr.forced, rr.damage, rr.cannot, rr.when, mec109.multiple-staging-areas, faq.lasting-effects (data/rules/entries.json).
import { describe, it } from "vitest";

import { attack, cardSpecs, defend, flag, handCount, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for the Breaking of the Fellowship Nightmare deck: one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests). What a row cannot say is a test in lines.test.ts titled with the line id.
const ROWS: readonly Row[] = [
  { line: "906602:A:3", name: "Shadow: 2 damage to an ally the defending player controls", layout: { play: ["ally"] }, act: attack("f3", { shadow: "906602", undefended: true }), expect: zone("ally", "discard") },
  { line: "906603:A:2", name: "Forced: after Isengard Tracker destroys a character it moves to the first player's staging area", layout: { play: ["ally"] }, act: [attack("906603"), defend("ally")], expect: [zone("ally", "discard"), zone("906603", "staging")] },
  { line: "906603:A:3", name: "Shadow: after the attack the attacking enemy moves to the first player's staging area", layout: {}, act: attack("f3", { shadow: "906603", undefended: true }), expect: zone("f3", "staging") },
  { line: "906606:A:3", name: "Shadow: the defending player discards a random card from his hand", layout: { hand: ["filler"] }, act: attack("f3", { shadow: "906606", undefended: true }), expect: handCount(0) },
  { line: "906608:A:3", name: "Shadow: the defending character cannot ready until the end of the round", layout: {}, act: attack("f3", { shadow: "906608" }), expect: flag("dh1", "cannotReady") },
];

if (ROWS.length > 0) cardSpecs("breaking-of-the-fellowship", ROWS);
else describe("breaking-of-the-fellowship card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
