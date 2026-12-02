// Rules: rr.forced, rr.shadow-effects, rr.cannot, rr.travel, rr.engaged, rr.effects, rr.lasting-effects, rr.first-player, mec109.immune-to-player-card-effects, mec112.setup-journey-to-the-cross-roads (data/rules/entries.json); ledger lines 907101:A:2, 907102:A:2, 907102:A:3,
// 907103:A:1, 907103:A:2, 907103:A:3, 907104:A:1, 907104:A:2, 907105:A:1, 907105:A:2, 907106:A:1, 907106:A:2, 907107:A:1, 907107:A:2, 907108:A:2, 907108:A:3. The Journey to the Cross-roads Nightmare deck's records read on a table built from a layout (tableFromLayout),
// each row run again without the records of its line. What a row cannot hold (who chooses, what a card does not give) is in nightmare-lines.test.ts, each title starting with its line id.
import { announce, answer, attack, cardSpecs, classFlag, count, damageOn, defend, endPhase, exhausted, flag, offers, reveal, resolve, stat, travel, zone, type Row } from "../../../../test/harness/card-spec.ts";

const GATE = "144027";
const WARRIOR = "907102";
const under = (code: string) => ({ code, to: GATE });
const ROWS: readonly Row[] = [
  // 907101:A:2 Setup: 1 Southron Warrior per player goes facedown under The Cross-roads (the Harad deck), the rest are set aside out of play.
  { line: "907101:A:2", name: "Setup: with 2 players 2 Warriors go into the Harad deck and the other 2 are set aside out of play", layout: { seats: 2, nightmare: "907101", deck: [WARRIOR, WARRIOR, WARRIOR, WARRIOR], piles: { haradDeck: ["144028"] } }, act: resolve("907101", "setup"), expect: [count(WARRIOR, "haradDeck", 2), count(WARRIOR, "setAside", 2), count(WARRIOR, "encounterDeck", 0)] },
  { line: "907101:A:2", name: "Setup: with 1 player 1 Warrior goes into the Harad deck and the 3 others are set aside, the one already in the discard pile too", layout: { nightmare: "907101", deck: [WARRIOR, WARRIOR], discard: [WARRIOR, WARRIOR], piles: { haradDeck: ["144028"] } }, act: resolve("907101", "setup"), expect: [count(WARRIOR, "haradDeck", 1), count(WARRIOR, "setAside", 3), count(WARRIOR, "encounterDiscard", 0)] },

  // 907102 Southron Warrior. A:2 Forced: after it engages you, discard an ally you control.
  { line: "907102:A:2", name: "Forced: after it engages you, you discard an ally you control", layout: { play: ["ally"], engaged: ["907102"], deck: ["f0"] }, act: announce("engaged", "907102"), expect: [zone("ally", "discard")] },
  // A:3 Shadow: attacking enemy gets +1 Attack (+2 Attack instead if the defending character is damaged).
  { line: "907102:A:3", name: "Shadow: the attacker gets +1 Attack when nobody defends", layout: {}, act: attack("f3", { shadow: WARRIOR, undefended: true }), expect: damageOn("dh1", 2) },
  { line: "907102:A:3", name: "Shadow: the attacker gets +1 Attack when the defending character has no damage", layout: { play: ["ally"] }, act: [attack("f3", { shadow: WARRIOR }), defend("ally")], expect: damageOn("ally", 1) },
  { line: "907102:A:3", name: "Shadow: the attacker gets +2 Attack instead when the defending character is damaged", layout: { play: [{ code: "ally", damage: 1 }] }, act: [attack("f3", { shadow: WARRIOR }), defend("ally")], expect: damageOn("ally", 3) },

  // 907103 Southron Rearguard. A:1 Cannot have attachments or be placed under The Black Gate. A:2 -1 engagement cost for each progress token on stage 1B. A:3 Shadow: return attacking enemy to staging area.
  { line: "907103:A:1", name: "it cannot have attachments", layout: { staging: ["907103"] }, act: [], expect: flag("907103", "cannotHaveAttachments") },
  { line: "907103:A:1", name: "it cannot be placed under The Black Gate: it stays in the staging area when the Gate takes an enemy", layout: { staging: [GATE, "907103", "144057"], phase: "Planning" }, act: endPhase, expect: [zone("907103", "staging"), zone("144057", "under")] },
  { line: "907103:A:2", name: "its engagement cost falls by 1 for each progress token on stage 1B (38 - 3)", layout: { staging: ["907103"], progress: 3 }, act: [], expect: stat("907103", "engagementCost", 35) },
  { line: "907103:A:3", name: "Shadow: the attacking enemy returns to the staging area and its attack deals no damage", layout: { engaged: ["f3"] }, act: attack("f3", { shadow: "907103", undefended: true }), expect: [zone("f3", "staging"), damageOn("dh1", 0)] },

  // 907104 Wooded Glade. A:1 While it is the active location, treat each non-objective attachment's text box as blank. A:2 Shadow: discard a non-objective attachment you control.
  { line: "907104:A:1", name: "while it is the active location a non-objective attachment's text box is blank", layout: { active: "907104", attached: [{ code: "attachment", to: "dh1" }] }, act: [], expect: flag("attachment", "blankText") },
  { line: "907104:A:2", name: "Shadow: the defending player discards a non-objective attachment they control", layout: { attached: [{ code: "attachment", to: "dh1" }] }, act: attack("f3", { shadow: "907104", undefended: true }), expect: zone("attachment", "discard") },

  // 907105 Dense Fern-brake. A:1 While it is the active location, enemies in the staging area are immune to player card effects. A:2 Shadow: exhaust a character you control.
  { line: "907105:A:1", name: "while it is the active location an enemy in the staging area is immune to player card effects", layout: { active: "907105", staging: ["f3"] }, act: [], expect: flag("f3", "immuneToPlayerCards") },
  { line: "907105:A:2", name: "Shadow: the defending player exhausts a character they control", layout: {}, act: attack("f3", { shadow: "907105", undefended: true }), expect: exhausted("dh1") },

  // 907106 Shadowy Thicket. A:1 +2 Threat for each facedown card under The Black Gate. A:2 Travel: the first player reveals the top facedown card under The Cross-roads and adds it to the staging area to travel here.
  { line: "907106:A:1", name: "it gets +2 Threat for each facedown card under The Black Gate (2 cards: 2 + 4)", layout: { staging: ["907106", GATE], under: [under("144057"), under("144058")] }, act: [], expect: stat("907106", "threat", 6) },
  { line: "907106:A:2", name: "Travel: the top card of the Harad deck is revealed and added to the staging area, and the players travel here", layout: { phase: "Travel", staging: ["907106"], piles: { haradDeck: ["144057"] }, engaged: ["f3"], deck: ["f0"] }, act: travel("907106"), expect: [zone("144057", "staging"), zone("907106", "activeLocation")] },
  { line: "907106:A:2", name: "Travel: with the Harad deck empty the players cannot travel here, whatever the encounter deck holds", layout: { phase: "Travel", staging: ["907106"], engaged: ["f3"], deck: ["f0"] }, act: [], expect: offers("Travel", undefined, false) },

  // 907107 Blind Wrath. A:1 When Revealed: until the end of the round each Harad enemy in the staging area gets +2 Threat, -30 engagement cost and cannot be optionally engaged. A:2 Shadow: attacking enemy gets +1 Attack; if the attack destroys a character, return it to the staging area.
  { line: "907107:A:1", name: "When Revealed: a Harad enemy in the staging area gets +2 Threat and -30 engagement cost (2 + 2, 40 - 30)", layout: { staging: ["144057"], deck: ["f0"] }, act: reveal("907107"), expect: [stat("144057", "threat", 4), stat("144057", "engagementCost", 10)] },
  { line: "907107:A:1", name: "When Revealed: a Harad enemy that enters the staging area later in the round gets the same (2 + 2, 40 - 30)", layout: { deck: ["f0"] }, act: [reveal("907107"), reveal("144057")], expect: [stat("144057", "threat", 4), stat("144057", "engagementCost", 10), classFlag("144057", "cannotBeOptionallyEngaged")] },
  { line: "907107:A:1", name: "When Revealed: a Harad enemy in the staging area cannot be optionally engaged", layout: { staging: ["144057"], deck: ["f0"] }, act: reveal("907107"), expect: classFlag("144057", "cannotBeOptionallyEngaged") },
  { line: "907107:A:2", name: "Shadow: the attacker gets +1 Attack", layout: {}, act: attack("f3", { shadow: "907107", undefended: true }), expect: damageOn("dh1", 2) },
  { line: "907107:A:2", name: "Shadow: when the attack destroys a character the attacking enemy returns to the staging area", layout: { play: [{ code: "ally", damage: 1 }] }, act: [attack("144057", { shadow: "907107" }), defend("ally")], expect: [zone("ally", "discard"), zone("144057", "staging")] },

  // 907108 Ware! Ware! A:2 When Revealed: either place this card facedown under The Black Gate, or put the top card under The Cross-roads into play engaged with you. A:3 Shadow: choose an enemy in the staging area; engage that enemy and deal it a shadow card.
  { line: "907108:A:2", name: "When Revealed: the first option places this card facedown under The Black Gate", layout: { staging: [GATE], deck: ["f0", "f0"], piles: { haradDeck: ["144057"] } }, act: [reveal("907108"), answer("place")], expect: zone("907108", "under") },
  { line: "907108:A:2", name: "When Revealed: the second option puts the top Harad card into play engaged with you, not revealed", layout: { staging: [GATE], deck: ["f0", "f0"], piles: { haradDeck: ["144057"] } }, act: [reveal("907108"), answer("engage")], expect: [zone("144057", "engaged"), count("144057", "haradDeck", 0)] },
  { line: "907108:A:3", name: "Shadow: the chosen enemy in the staging area is engaged and dealt a shadow card", layout: { staging: ["f3"], deck: ["f0", "f0"] }, act: attack("144057", { shadow: "907108", undefended: true }), expect: [zone("f3", "engaged")] },
  { line: "907108:A:3", name: "Shadow: only the chosen enemy engages, the other stays in the staging area", layout: { staging: ["f3", "144028"], deck: ["f0", "f0"] }, act: [attack("144057", { shadow: "907108", undefended: true }), answer("144028")], expect: [zone("144028", "engaged"), zone("f3", "staging")] },
];
cardSpecs("journey-to-the-cross-roads", ROWS);
