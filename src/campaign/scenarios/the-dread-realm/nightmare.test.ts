// Rules: mec108.reanimated-dead, mec108.time-x, mec108.side-quests-in-play, rr.replacement-effects, rr.cannot, rr.immune, rr.travel, rr.cost, rr.running-out-of-cards, rr.attachment-cards, rr.step-6-4a, rr.step-6-4-2, rr.lasting-effects, rr.removed-from-game, rr.then, faq.additional-attacks (data/rules/entries.json).
import { describe, it } from "vitest";

import { attachedTo, cardSpecs, flag, resolve, resourcesOn, reveal, stat, travel, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for the Dread Realm Nightmare deck (904501 to 904509): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests). What a row cannot say is a test in nightmare-lines.test.ts titled with the line id.
// The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points; every seat starts at threat 28; the filler enemy f3 has 1 Attack, 3 Threat and an engagement cost of 50; a layout's current stage is on its B side.
const STAGE1 = "10150";
const STAGE2 = "10151";
const DAECHANAR = "10153";
const INNER = "904504";
const HALLS = "904505";
const POWER = "904506";
const LOST = "904508";
const GIFT = "904509";

const ROWS: readonly Row[] = [
  { line: "904504:A:1", name: "While it is in the staging area progress cannot be placed on it", layout: { stage: STAGE1, staging: [INNER] }, act: [], expect: flag(INNER, "noProgressPlaced") },
  { line: "904504:A:2", name: "Travel: the top 3 cards of the encounter deck are discarded and the When Revealed effect of each Sorcery card among them resolves (Power Beyond Death attaches to the main quest)", layout: { stage: STAGE1, phase: "Travel", staging: [INNER], deck: [POWER, "f0", "f0", "f0"] }, act: travel(INNER), expect: [attachedTo(POWER, STAGE1), zone(INNER, "activeLocation")] },

  { line: "904505:A:1", name: "While it is in the staging area each Sorcery attachment in play is immune to player card effects", layout: { stage: STAGE1, staging: [HALLS], attached: [{ code: POWER, to: STAGE1, encounter: true }] }, act: [], expect: flag(POWER, "immuneToPlayerCards") },

  { line: "904506:A:2", name: "When Revealed: it attaches to the main quest card", layout: { stage: STAGE1 }, act: resolve(POWER, "whenRevealed"), expect: attachedTo(POWER, STAGE1) },
  { line: "904506:A:2", name: "Attached to the main quest it gives Daechanar +2 Defense (5 becomes 7)", layout: { stage: STAGE2, staging: [DAECHANAR], attached: [{ code: POWER, to: STAGE2, encounter: true }] }, act: [], expect: stat(DAECHANAR, "defense", 7) },

  { line: "904508:A:1", name: "When Revealed: it attaches to the first player's threat dial (lying in play, not on a card)", layout: { stage: STAGE1 }, act: resolve(LOST, "whenRevealed"), expect: zone(LOST, "play") },

  { line: "904509:A:1", name: "Time 5: revealed, it holds 5 time counters", layout: { stage: STAGE1, deck: ["f0"] }, act: reveal(GIFT), expect: resourcesOn(GIFT, 5) },
];

if (ROWS.length > 0) cardSpecs("the-dread-realm", ROWS);
else describe("the-dread-realm Nightmare card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
