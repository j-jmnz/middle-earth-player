// Rules: mec108.day-and-night, mec108.side-quests-in-play, rr.search, rr.forced, rr.travel, rr.shadow-effects, rr.damage, rr.attachment-cards, rr.victory, rr.destroy, rr.first-player, rr.defending-player, rr.then (data/rules/entries.json).
import { describe, it } from "vitest";

import { announce, attachedTo, attack, cardSpecs, count, damageOn, deckCount, flag, offers, progressOn, resolve, travel, resourcesOn, reveal, stat, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for the Wastes of Eriador Nightmare deck (9040): one row for each record whose behaviour needs a game moment. `cardSpecs` runs each row again without the records of its line and fails a row that still passes.
// Day is the Daybreak objective in the staging area, Night the Nightfall one (mec108.day-and-night). Every row has its Day twin or its Night twin where the line changes with the time.
const DAYBREAK = "10011";
const NIGHTFALL = "10012";
const STAGE1 = "10013";
const NORTHERN_WARG = "10018";
const PACK_HUNTERS = "904002";
const SHROUDED = "904003";
const SNOWY = "904004";
const WOLVES = "904005";
const HAIL = "904006";
const STAND = "904007";
const OFF_TRACK = "904008";
const FILLERS = (count: number): readonly string[] => Array.from({ length: count }, () => "f0");

const ROWS: readonly Row[] = [
  { line: "904002:A:1", name: "While it is Night the engagement cost is 30 less", layout: { stage: STAGE1, staging: [NIGHTFALL, PACK_HUNTERS] }, act: [], expect: stat(PACK_HUNTERS, "engagementCost", 15) },
  { line: "904002:A:2", name: "Forced: by day a Warg among the top 5 cards is put into play engaged with the player", layout: { stage: STAGE1, staging: [DAYBREAK], engaged: [PACK_HUNTERS], deck: [...FILLERS(2), NORTHERN_WARG, ...FILLERS(2)] }, act: announce("engaged", PACK_HUNTERS), expect: zone(NORTHERN_WARG, "engaged") },
  { line: "904002:A:2", name: "Forced: at Night a Warg among the top 10 cards is put into play engaged with the player", layout: { stage: STAGE1, staging: [NIGHTFALL], engaged: [PACK_HUNTERS], deck: [...FILLERS(9), NORTHERN_WARG] }, act: announce("engaged", PACK_HUNTERS), expect: zone(NORTHERN_WARG, "engaged") },

  { line: "904003:A:1", name: "At Night no progress is placed on it", layout: { stage: STAGE1, staging: [NIGHTFALL, SHROUDED] }, act: [], expect: flag(SHROUDED, "noProgressPlaced") },
  { line: "904003:A:2", name: "Travel: Daybreak flips to Nightfall", layout: { stage: STAGE1, staging: [DAYBREAK, SHROUDED], deck: FILLERS(3) }, act: resolve(SHROUDED, "travel"), expect: zone(NIGHTFALL, "staging") },
  { line: "904003:A:3", name: "Shadow: +1 Attack and, by day, no other shadow card", layout: { stage: STAGE1, staging: [DAYBREAK], deck: FILLERS(3) }, act: attack("f3", { shadow: SHROUDED, undefended: true }), expect: [damageOn("dh1", 2), deckCount(3)] },
  { line: "904003:A:3", name: "Shadow: at Night another shadow card is dealt to the attacker", layout: { stage: STAGE1, staging: [NIGHTFALL], deck: FILLERS(3) }, act: attack("f3", { shadow: SHROUDED, undefended: true }), expect: [damageOn("dh1", 2), deckCount(2)] },

  { line: "904004:A:1", name: "While it is in the staging area an enemy there cannot take damage", layout: { stage: STAGE1, staging: [DAYBREAK, SNOWY, "f3"] }, act: [], expect: flag("f3", "cannotTakeDamage") },
  { line: "904004:A:2", name: "Travel: by day the player deals 1 damage to an exhausted character", layout: { stage: STAGE1, phase: "Travel", staging: [DAYBREAK, SNOWY], deck: FILLERS(3), exhaustedCards: ["dh1"] }, act: travel(SNOWY), expect: [damageOn("dh1", 1), zone(SNOWY, "activeLocation")] },
  { line: "904004:A:2", name: "Travel: at Night the damage is 2", layout: { stage: STAGE1, phase: "Travel", staging: [NIGHTFALL, SNOWY], deck: FILLERS(3), exhaustedCards: ["dh1"] }, act: travel(SNOWY), expect: [damageOn("dh1", 2), zone(SNOWY, "activeLocation")] },
  { line: "904004:A:2", name: "Travel: with no exhausted character the players cannot pay and cannot travel here", layout: { stage: STAGE1, phase: "Travel", staging: [DAYBREAK, SNOWY], deck: FILLERS(3) }, act: [], expect: offers("Travel", undefined, false) },

  { line: "904005:A:1", name: "When Revealed: it attaches to the quest and gives it 3 quest points", layout: { stage: STAGE1, staging: [DAYBREAK], deck: FILLERS(2) }, act: reveal(WOLVES), expect: [zone(WOLVES, "attached"), stat(STAGE1, "questPoints", 23)] },
  { line: "904005:A:1", name: "While attached no Warg can be optionally engaged", layout: { stage: STAGE1, staging: [DAYBREAK, NORTHERN_WARG], deck: FILLERS(2) }, act: reveal(WOLVES), expect: flag(NORTHERN_WARG, "cannotBeOptionallyEngaged") },
  { line: "904005:A:2", name: "Shadow: at Night 2 more shadow cards are dealt to the attacker", layout: { stage: STAGE1, staging: [NIGHTFALL], deck: FILLERS(4) }, act: attack("f3", { shadow: WOLVES, undefended: true }), expect: deckCount(2) },

  { line: "904006:A:1", name: "When Revealed: by day 1 damage to a character committed to the quest and no attachment is discarded", layout: { stage: STAGE1, staging: [DAYBREAK], phase: "Quest", committed: ["dh1"], attached: [{ code: "attachment", to: "dh1" }], deck: FILLERS(2) }, act: reveal(HAIL), expect: [damageOn("dh1", 1), attachedTo("attachment", "dh1")] },
  { line: "904006:A:1", name: "When Revealed: at Night an attachment is discarded from the damaged character", layout: { stage: STAGE1, staging: [NIGHTFALL], phase: "Quest", committed: ["dh1"], attached: [{ code: "attachment", to: "dh1" }], deck: FILLERS(2) }, act: reveal(HAIL), expect: [damageOn("dh1", 1), zone("attachment", "discard")] },
  { line: "904006:A:2", name: "Shadow: the defending player discards 1 attachment by day", layout: { stage: STAGE1, staging: [DAYBREAK], attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }] }, act: attack("f3", { shadow: HAIL, undefended: true }), expect: count("attachment", "discard", 1) },
  { line: "904006:A:2", name: "Shadow: at Night the defending player discards 2 attachments", layout: { stage: STAGE1, staging: [NIGHTFALL], attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }] }, act: attack("f3", { shadow: HAIL, undefended: true }), expect: count("attachment", "discard", 2) },

  { line: "904007:A:1", name: "When Revealed: by day the Time objective flips to Nightfall and cannot flip back", layout: { stage: STAGE1, staging: [DAYBREAK], deck: FILLERS(2) }, act: reveal(STAND), expect: [zone(NIGHTFALL, "staging"), flag("table", "cannotFlipToDaybreak")] },
  { line: "904007:A:2", name: "Response: after an enemy is destroyed it gets a resource token", layout: { stage: STAGE1, staging: [DAYBREAK, { code: STAND, resources: 0 }, "f3", "f0"] }, act: resolve(STAND, "response"), expect: resourcesOn(STAND, 1) },
  { line: "904007:A:2", name: "Response: with 2 tokens for the player it goes to the victory display", layout: { stage: STAGE1, staging: [DAYBREAK, { code: STAND, resources: 1 }, "f3", "f0"] }, act: resolve(STAND, "response"), expect: zone(STAND, "victory") },

  { line: "904008:A:2", name: "Forced: at the end of the round progress comes off the main quest for each Warg in play", layout: { stage: STAGE1, progress: 5, staging: [DAYBREAK, OFF_TRACK, NORTHERN_WARG, NORTHERN_WARG] }, act: announce("endOfRound"), expect: progressOn(STAGE1, 3) },
  { line: "904008:A:3", name: "Response: when it is defeated a non-unique Warg in the staging area is discarded", layout: { stage: STAGE1, staging: [DAYBREAK, OFF_TRACK, NORTHERN_WARG] }, act: resolve(OFF_TRACK, "response"), expect: zone(NORTHERN_WARG, "encounterDiscard") },
];

if (ROWS.length > 0) cardSpecs("the-wastes-of-eriador", ROWS);
else describe("the-wastes-of-eriador card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
