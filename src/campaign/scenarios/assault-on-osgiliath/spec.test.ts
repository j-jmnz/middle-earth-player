// Rules: rr.reveal, rr.shadow-effects, ltp.undefended-attack, rr.attachment-cards, rr.discard-pile-and-victory-display (data/rules/entries.json); ledger lines 06092:A:1, 06092:A:2.
import { describe, it } from "vitest";

import { announce, attack, attachedTo, cardSpecs, count, damageOn, defend, exhausted, handCount, offers, resolve, resourcesOn, reveal, stagingThreat, stat, threat, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for Assault on Osgiliath (against-the-shadow part 7): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests). What a row cannot express (the control of locations, a Setup with choices, a Travel or an Action, the Shadow effects that read the
// locations of the first player, the archery total over a round) is a test titled with its line id in lines-control.test.ts, lines-setup.test.ts, lines-tower.test.ts, lines-shadows.test.ts, lines-gate.test.ts, lines-square.test.ts, lines-cards.test.ts and lines-nightmare.test.ts (the Nightmare setup card's Response, the cost order of Western Quarter, Invading Orc's Shadow with a Sentinel).
// The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points; every seat starts at threat 28.
const LIEUTENANT = "06092";
const VANGUARD = "05058";
const SOLDIER = "06093";
const MERCENARIES = "05052";
const PALACE = "902504";
const CRUMBLED = "902505";
const WEST = "06100";
const EAST = "06101";
const TOWER = "06103";

const ROWS: readonly Row[] = [
  // 06092:A:1 "When Revealed: Add the topmost Orc enemy from the encounter discard pile to the staging area." The topmost is the last card discarded; Southron Mercenaries (Harad) lies above both Orcs and is not one.
  { line: "06092:A:1", name: "When Revealed: the topmost Orc enemy of the encounter discard pile is added to the staging area, the card above it that is no Orc and the Orc under it staying", layout: { discard: [SOLDIER, VANGUARD, MERCENARIES] }, act: resolve(LIEUTENANT, "whenRevealed"), expect: [zone(VANGUARD, "staging"), zone(SOLDIER, "encounterDiscard"), zone(MERCENARIES, "encounterDiscard")] },

  // 06092:A:2 "Shadow: Defending player discards an attachment he controls (all of them if this attack is undefended)." f0 deals the Lieutenant's shadow card; two attachments on the defender's hero.
  { line: "06092:A:2", name: "Shadow: the defending player discards 1 attachment he controls when the attack is defended", layout: { attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }] }, act: attack("f0", { shadow: LIEUTENANT }), expect: count("attachment", "discard", 1) },
  { line: "06092:A:2", name: "Shadow: the defending player discards every attachment he controls when the attack is undefended", layout: { attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }] }, act: attack("f0", { shadow: LIEUTENANT, undefended: true }), expect: count("attachment", "discard", 2) },

  // The Nightmare deck (902501 to 902510). The first player controls the locations of `controlled`: West Quarter and East Quarter (Threat 2, no text that fires here), Ruined Tower and Western Quarter. The stand-in ally has Defense 1 and 2 hit points.
  // 902501:A:2 "Setup: Add Palace Remains to the staging area." The card is found in the encounter deck, not revealed.
  { line: "902501:A:2", name: "Setup: Palace Remains is found in the encounter deck and added to the staging area", layout: { nightmare: "902501", deck: ["f0", PALACE] }, act: resolve("902501", "setup"), expect: zone(PALACE, "staging") },

  // 902502 Invading Orc. A:1: after it attacks and destroys a character, that character's controller returns a location he controls (Orc: Attack 5 against Defense 1 destroys the ally). A:2 (Shadow): the same once the attack has dealt its damage (Haradrim Warrior: Attack 3 destroys the ally).
  { line: "902502:A:1", name: "Forced: after it destroys a character, the character's controller returns a location he controls to the staging area", layout: { controlled: [WEST], play: ["ally"] }, act: [attack("902502"), defend("ally")], expect: [zone("ally", "discard"), zone(WEST, "staging")] },
  { line: "902502:A:2", name: "Shadow: when the attack destroys a character, the defending player returns a location he controls to the staging area", layout: { controlled: [WEST], play: ["ally"] }, act: [attack("902503", { shadow: "902502" }), defend("ally")], expect: [zone("ally", "discard"), zone(WEST, "staging")] },

  // 902503 Haradrim Warrior. A:1, A:2: Archery X and a Threat of X, X the locations the first player controls (2). A:3: after it engages a player it gets +X Attack and +X Defense until the end of the round (Attack 3, Defense 3, X 2). A:4 (Shadow): 1 damage to the defending character (f3 1 + 0 - 2 deals none itself).
  { line: "902503:A:1", name: "its Archery is the number of locations the first player controls", layout: { controlled: [WEST, EAST], staging: ["902503"] }, act: [], expect: stat("902503", "archery", 2) },
  { line: "902503:A:2", name: "its Threat is X, the number of locations the first player controls (902503:constant:2)", layout: { controlled: [WEST, EAST], staging: ["902503"] }, act: [], expect: stat("902503", "threat", 2) },
  { line: "902503:A:3", name: "Forced: after it engages a player it gets +X Attack and +X Defense until the end of the round", layout: { controlled: [WEST, EAST], engaged: ["902503"] }, act: announce("engaged", "902503"), expect: [stat("902503", "attack", 5), stat("902503", "defense", 5)] },
  { line: "902503:A:4", name: "Shadow: 1 damage is dealt to the defending character", layout: {}, act: attack("f3", { shadow: "902503" }), expect: damageOn("dh1", 1) },

  // 902504 Palace Remains. A:1: +1 Threat for each resource token on it (Threat 0, 2 tokens). A:2: the players cannot travel here with fewer than 5 tokens. A:3: in the staging area, after a player takes control of a location it gets 1 resource.
  { line: "902504:A:1", name: "it has +1 Threat for each resource token on it", layout: { staging: [{ code: PALACE, resources: 2 }] }, act: [], expect: stat(PALACE, "threat", 2) },
  { line: "902504:A:2", name: "the players cannot travel here with fewer than 5 resource tokens on it", layout: { phase: "Travel", staging: [{ code: PALACE, resources: 4 }] }, act: [], expect: offers("Travel", undefined, false) },
  { line: "902504:A:3", name: "Forced: after a player takes control of a location, 1 resource token goes on it while it is in the staging area", layout: { staging: [PALACE, WEST] }, act: announce("controlTaken"), expect: resourcesOn(PALACE, 1) },

  // 902505 Crumbled Battlements. A:1: when a player takes control of it he shuffles the encounter discard pile into the deck and discards cards until an enemy is discarded, which is put into play engaged with him. With the deck empty, the only enemy lies in the discard pile.
  { line: "902505:A:1", name: "Forced: taking control of it shuffles the discard pile into the deck, discards down to an enemy and engages it with the player", layout: { staging: [CRUMBLED], deck: [], discard: ["f3"] }, act: announce("controlTaken", CRUMBLED), expect: [zone("f3", "engaged"), count("f3", "encounterDiscard", 0)] },

  // 902506 Eastern Quarter. A:1: when a player takes control of it he discards each event in his hand (the ally stays). A:2: while a player controls it, after the When Revealed effect of a treachery is canceled it returns to the staging area.
  { line: "902506:A:1", name: "Forced: taking control of it discards each event card in his hand", layout: { staging: ["902506"], hand: ["event", "event", "ally"] }, act: announce("controlTaken", "902506"), expect: handCount(1) },
  { line: "902506:A:2", name: "Forced: a player who controls it sees it return to the staging area after a treachery's When Revealed effect is canceled", layout: { controlled: ["902506"], staging: ["treachery"] }, act: announce("whenRevealedCanceled", "treachery"), expect: zone("902506", "staging") },

  // 902507 Western Quarter. A:1: when a player takes control of it he discards the highest cost attachment he controls (two attachments of cost 0 tie: one goes; the cost order is in lines-nightmare.test.ts). A:2: as Eastern Quarter's.
  { line: "902507:A:1", name: "Forced: taking control of it discards the highest cost attachment he controls", layout: { staging: ["902507"], attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }] }, act: announce("controlTaken", "902507"), expect: count("attachment", "discard", 1) },
  { line: "902507:A:2", name: "Forced: a player who controls it sees it return to the staging area after a treachery's When Revealed effect is canceled", layout: { controlled: ["902507"], staging: ["treachery"] }, act: announce("whenRevealedCanceled", "treachery"), expect: zone("902507", "staging") },

  // 902508 Relentless Attack. A:2: it attaches to the current quest; each enemy gets -X engagement cost, X the locations the players control (2); at the beginning of the encounter phase, with fewer than X enemies in the staging area, 1 encounter card is revealed.
  { line: "902508:A:2", name: "When Revealed: it attaches to the current quest", layout: { deck: ["f0"] }, act: reveal("902508"), expect: attachedTo("902508", "06091") },
  { line: "902508:A:2", name: "each enemy gets -X engagement cost, X the locations the players control", layout: { controlled: [WEST, EAST], staging: ["f3"], deck: ["f0"] }, act: reveal("902508"), expect: stat("f3", "engagementCost", 48) },
  { line: "902508:A:2", name: "at the beginning of the encounter phase, with fewer enemies in the staging area than X, 1 encounter card is revealed", layout: { phase: "Encounter", controlled: [WEST, EAST], attached: [{ code: "902508", to: "06091" }], staging: ["f0"], deck: ["f3"] }, act: resolve("902508", "forced"), expect: zone("f3", "staging") },

  // 902509 Overrun Defenses. A:1: the staging area's total Threat grows by X, the locations the players control (2; f3 has Threat 3); with X under 4 each player raises his threat by 2. A:2 (Shadow): exhaust a ready character he controls, 2 with 4 or more locations (dh1 defends and is exhausted).
  { line: "902509:A:1", name: "When Revealed: the total Threat in the staging area grows by the locations the players control and each player raises his threat by 2 with fewer than 4", layout: { controlled: [WEST, EAST], staging: ["f3"] }, act: resolve("902509", "whenRevealed"), expect: [stagingThreat(5), threat(30)] },
  { line: "902509:A:1", name: "When Revealed: with 4 locations controlled no threat is raised (the staging area grows by 4)", layout: { controlled: [WEST, EAST, TOWER, "902507"], staging: ["f3"] }, act: resolve("902509", "whenRevealed"), expect: [stagingThreat(7), threat(28)] },
  { line: "902509:A:2", name: "Shadow: the defending player exhausts a character he controls besides the defender", layout: { controlled: [WEST], play: ["ally"] }, act: attack("f3", { shadow: "902509" }), expect: [exhausted("dh2"), exhausted("ally", false)] },
  { line: "902509:A:2", name: "Shadow: with 4 or more locations he exhausts 2 characters", layout: { controlled: [WEST, EAST, "06102", "06097"], staging: ["06099"], play: ["ally"] }, act: resolve("902509", "shadow"), expect: [exhausted("dh1"), exhausted("dh2") ] },

  // 902510 Pressed on All Sides. A:1: when the locations' total Threat (West Quarter 2) is greater than the staging area's (0), each player raises his threat by 2 and the quest phase ends. A:2 (Shadow): the attacker gets +1 Attack for each location the defending player controls (f0: 1 + 2 undefended).
  { line: "902510:A:1", name: "When Revealed: with more Threat in the locations the players control than in the staging area each player raises his threat by 2", layout: { phase: "Quest", controlled: [WEST], staging: ["f0"] }, act: resolve("902510", "whenRevealed"), expect: threat(30) },
  { line: "902510:A:2", name: "Shadow: the attacking enemy gets +1 Attack for each location the defending player controls", layout: { controlled: [WEST, EAST] }, act: attack("f0", { shadow: "902510", undefended: true }), expect: damageOn("dh1", 3) },
];

if (ROWS.length > 0) cardSpecs("assault-on-osgiliath", ROWS);
else describe("assault-on-osgiliath card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
