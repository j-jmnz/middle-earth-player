// Rules: mec108.thaurdir, mec108.battle, mec108.side-quests-in-play, rr.shadow-effects, rr.step-6-2, rr.step-6-4a, rr.forced, rr.first-player, rr.cancel, rr.immune, rr.travel, rr.cost, rr.then, rr.explored, rr.response, rr.attachment-cards, rr.lasting-effects, faq.enemy-attacks-outside-combat, faq.lasting-effects (data/rules/entries.json).
import { describe, it } from "vitest";

import { announce, answer, attack, attachedTo, cardSpecs, count, damageOn, flag, reveal, resolve, stat, threat, travel, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for the Battle of Carn Dûm Nightmare deck (904401 to 904411): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests). What a row cannot say is a test in nightmare-lines.test.ts titled with the line id.
// The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points; every seat starts at threat 28; the filler enemy f3 has 1 Attack, 3 Threat and an engagement cost of 50; a layout's current stage is on its B side.
const STAGE1 = "10125";
const CAPTAIN = "10127";
const WIGHT = "904402";
const ELITE = "904403";
const TOWER = "904404";
const GATES = "904405";
const DEATH = "904406";
const MARE = "904408";
const SEVER = "904411";
const DECK = ["f0", "f0", "f0", "f0", "f0", "f0"];

const ROWS: readonly Row[] = [
  { line: "904402:A:1", name: "Forced after it enters play (revealed): it is dealt 2 shadow cards", layout: { staging: [WIGHT], deck: DECK }, act: announce("encounterEnteredPlay", WIGHT), expect: count("f0", "shadow", 2) },
  { line: "904402:A:1", name: "Forced after it is added to the staging area by a search: it is dealt 2 shadow cards", layout: { staging: [WIGHT], deck: DECK }, act: announce("searchedIntoPlay", WIGHT), expect: count("f0", "shadow", 2) },

  { line: "904403:A:2", name: "Shadow: the defending player raises his threat by 4", layout: {}, act: [attack("f3", { shadow: ELITE, undefended: true }), answer("threat")], expect: threat(32) },
  { line: "904403:A:2", name: "Shadow: or discards an ally he controls", layout: { play: ["ally"] }, act: [attack("f3", { shadow: ELITE, undefended: true }), answer("ally")], expect: [zone("ally", "discard"), threat(28)] },

  { line: "904404:A:1", name: "While in the staging area no shadow effect can be canceled", layout: { staging: [TOWER] }, act: [], expect: flag("table", "allShadowsUncancelable") },
  { line: "904404:A:2", name: "Travel: each player deals 2 damage to a character he controls to travel here", layout: { phase: "Travel", staging: [TOWER] }, act: travel(TOWER), expect: [damageOn("dh1", 2), zone(TOWER, "activeLocation")] },

  { line: "904405:A:1", name: "Forced after it is explored: it is dealt as a shadow card to the enemy in the staging area", layout: { discard: [GATES], staging: ["f3"] }, act: announce("locationExplored", GATES), expect: count(GATES, "shadow", 1) },
  { line: "904405:A:2", name: "Shadow: the attacker gets +1 Attack (1 + 1 damage)", layout: {}, act: attack("f3", { shadow: GATES, undefended: true }), expect: damageOn("dh1", 2) },

  { line: "904406:A:1", name: "When Revealed: each player discards the top 3 cards of his deck", layout: { deckOf: ["filler", "filler", "filler", "filler", "filler", "filler"] }, act: resolve(DEATH, "whenRevealed"), expect: count("filler", "deck", 3) },
  { line: "904406:A:1", name: "When Revealed: with no attachment discarded by it, it gains surge and the next card is revealed", layout: { deck: ["f0", "f0"], deckOf: ["filler", "filler", "filler", "filler"] }, act: reveal(DEATH), expect: zone("f0", "staging") },
  { line: "904406:A:1", name: "When Revealed: each attachment a player controls with the title of a card in his discard pile is discarded", layout: { attached: [{ code: "attachment", to: "dh1" }], deckOf: ["attachment", "filler", "filler", "filler", "filler"] }, act: resolve(DEATH, "whenRevealed"), expect: zone("attachment", "discard") },

  { line: "904408:A:2", name: "Shadow: Black Mare attaches to Thaurdir", layout: { staging: [CAPTAIN] }, act: attack("f3", { shadow: MARE, undefended: true }), expect: attachedTo(MARE, CAPTAIN) },

  { line: "904411:A:2", name: "While in the staging area Thaurdir gets +2 Threat and +2 Attack and cannot take damage", layout: { stage: STAGE1, staging: [SEVER, CAPTAIN] }, act: [], expect: [stat(CAPTAIN, "threat", 6), stat(CAPTAIN, "attack", 8), flag(CAPTAIN, "cannotTakeDamage")] },
];

if (ROWS.length > 0) cardSpecs("the-battle-of-carn-dum", ROWS);
else describe("the-battle-of-carn-dum Nightmare card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
