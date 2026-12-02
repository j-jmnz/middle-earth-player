// Rules: rr.reveal, rr.shadow-effects, ltp.undefended-attack, rr.attachment-cards, rr.discard-pile-and-victory-display (data/rules/entries.json); ledger lines 06092:A:1, 06092:A:2.
import { describe, it } from "vitest";

import { attack, cardSpecs, count, resolve, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for Assault on Osgiliath (against-the-shadow part 7): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests). What a row cannot express (the control of locations, a Setup with choices, a Travel or an Action, the Shadow effects that read the
// locations of the first player, the archery total over a round) is a test titled with its line id in lines-control.test.ts, lines-setup.test.ts, lines-tower.test.ts, lines-shadows.test.ts, lines-gate.test.ts, lines-square.test.ts and lines-cards.test.ts.
// The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points; every seat starts at threat 28.
const LIEUTENANT = "06092";
const VANGUARD = "05058";
const SOLDIER = "06093";
const MERCENARIES = "05052";

const ROWS: readonly Row[] = [
  // 06092:A:1 "When Revealed: Add the topmost Orc enemy from the encounter discard pile to the staging area." The topmost is the last card discarded; Southron Mercenaries (Harad) lies above both Orcs and is not one.
  { line: "06092:A:1", name: "When Revealed: the topmost Orc enemy of the encounter discard pile is added to the staging area, the card above it that is no Orc and the Orc under it staying", layout: { discard: [SOLDIER, VANGUARD, MERCENARIES] }, act: resolve(LIEUTENANT, "whenRevealed"), expect: [zone(VANGUARD, "staging"), zone(SOLDIER, "encounterDiscard"), zone(MERCENARIES, "encounterDiscard")] },

  // 06092:A:2 "Shadow: Defending player discards an attachment he controls (all of them if this attack is undefended)." f0 deals the Lieutenant's shadow card; two attachments on the defender's hero.
  { line: "06092:A:2", name: "Shadow: the defending player discards 1 attachment he controls when the attack is defended", layout: { attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }] }, act: attack("f0", { shadow: LIEUTENANT }), expect: count("attachment", "discard", 1) },
  { line: "06092:A:2", name: "Shadow: the defending player discards every attachment he controls when the attack is undefended", layout: { attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }] }, act: attack("f0", { shadow: LIEUTENANT, undefended: true }), expect: count("attachment", "discard", 2) },

  // 902501 Assault on Osgiliath Nightmare.
  // 902501:A:2 printed: Setup: Add Palace Remains to the staging area.
  // records 902501:setup:1; timing setup
  { line: "902501:A:2", name: "Setup: Add Palace Remains to the staging area.", todo: "write the row from the printed line (1 record, timing setup)", layout: {}, act: [], expect: [] },
  // 902501:A:3 printed: If there are more Osgiliath locations in the staging area than players in the game, this card gains: 'Response: At the beginning of the quest phase, choose 1 non-unique location. If the players quest successfully this phase, remaining progress made beyond the active location's quest points is placed on the chosen location.'
  // records 902501:response:1; timing response
  { line: "902501:A:3", name: "If there are more Osgiliath locations in the staging area than players", todo: "write the row from the printed line (1 record, timing response)", layout: {}, act: [], expect: [] },

  // 902502 Invading Orc.
  // 902502:A:1 printed: Forced: After Invading Orc attacks and destroys a character, that character's controller returns a location he controls to the staging area.
  // records 902502:forced:1; timing forced
  { line: "902502:A:1", name: "Forced: After Invading Orc attacks and destroys a character, that", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },
  // 902502:A:2 printed: Shadow: If this attack destroys a character, return a location you control to the staging area.
  // records 902502:shadow:1; timing shadow
  { line: "902502:A:2", name: "Shadow: If this attack destroys a character, return a location you", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 902503 Haradrim Warrior.
  // 902503:A:1 printed: Archery X.
  // records 902503:constant:1; timing constant
  { line: "902503:A:1", name: "Archery X.", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 902503:A:3 printed: Forced: After Haradrim Warrior engages a player, it gets +X Attack and +X Defense until the end of the round.
  // records 902503:forced:1; timing forced
  { line: "902503:A:3", name: "Forced: After Haradrim Warrior engages a player, it gets +X Attack and", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },
  // 902503:A:4 printed: Shadow: Deal 1 damage to defending character.
  // records 902503:shadow:1; timing shadow
  { line: "902503:A:4", name: "Shadow: Deal 1 damage to defending character.", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 902504 Palace Remains.
  // 902504:A:1 printed: Immune to player card effects. Palace Remains gets +1 Threat for each resource token on it.
  // records 902504:constant:1; timing constant
  { line: "902504:A:1", name: "Immune to player card effects. Palace Remains gets +1 Threat for each", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 902504:A:2 printed: The players cannot travel here unless there are at least 5 resource tokens on Palace Remains.
  // records 902504:constant:2; timing constant
  { line: "902504:A:2", name: "The players cannot travel here unless there are at least 5 resource", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 902504:A:3 printed: While Palace Remains is in the staging area, it gains 'Forced: After a player takes control of a location, place 1 resource token here.'
  // records 902504:forced:1; timing forced
  { line: "902504:A:3", name: "While Palace Remains is in the staging area, it gains 'Forced: After a", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },

  // 902505 Crumbled Battlements.
  // 902505:A:1 printed: Forced: When you take control of Crumbled Battlements, shuffle the encounter discard pile into the encounter deck and discard cards from the encounter deck until an enemy is discarded. Put the discarded enemy into play engaged with you.
  // records 902505:forced:1; timing forced
  { line: "902505:A:1", name: "Forced: When you take control of Crumbled Battlements, shuffle the", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },

  // 902506 Eastern Quarter.
  // 902506:A:1 printed: Forced: When you take control of Eastern Quarter, discard each event card in your hand.
  // records 902506:forced:1; timing forced
  { line: "902506:A:1", name: "Forced: When you take control of Eastern Quarter, discard each event", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },
  // 902506:A:2 printed: While a player controls Eastern Quarter it gains: 'Forced: After the 'when revealed' effect of a treachery is canceled, return Eastern Quarter to the staging area.'
  // records 902506:forced:2; timing forced
  { line: "902506:A:2", name: "While a player controls Eastern Quarter it gains: 'Forced: After the", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },

  // 902507 Western Quarter.
  // 902507:A:1 printed: Forced: When you take control of Western Quarter, discard the highest cost attachment you control.
  // records 902507:forced:1; timing forced
  { line: "902507:A:1", name: "Forced: When you take control of Western Quarter, discard the highest", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },
  // 902507:A:2 printed: While a player controls Western Quarter it gains: 'Forced: After the 'when revealed' effect of a treachery is canceled, return Western Quarter to the staging area.'
  // records 902507:forced:2; timing forced
  { line: "902507:A:2", name: "While a player controls Western Quarter it gains: 'Forced: After the", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },

  // 902508 Relentless Attack.
  // 902508:A:2 printed: When Revealed: Attach to the current quest. (Counts as a Condition attachment with the text: 'Each enemy gets -X engagement cost. X is the number of locations controlled by players. Forced: At the beginning of the encounter phase, if there are fewer than X enemies in the staging area, reveal an encounter card.')
  // records 902508:whenRevealed:1, 902508:constant:1, 902508:constant:2, 902508:forced:1; timing whenRevealed, constant, forced
  { line: "902508:A:2", name: "When Revealed: Attach to the current quest. (Counts as a Condition", todo: "write the row from the printed line (4 records, timing whenRevealed, constant, forced)", layout: {}, act: [], expect: [] },

  // 902509 Overrun Defenses.
  // 902509:A:1 printed: When Revealed: Add X to the total Threat in the staging area this phase. X is the number of locations the players control. If X is less than 4, Overrun Defenses gains doomed 2.
  // records 902509:whenRevealed:1; timing whenRevealed
  { line: "902509:A:1", name: "When Revealed: Add X to the total Threat in the staging area this", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 902509:A:2 printed: Shadow: Exhaust a character you control (2 characters instead of you control 4 or more locations).
  // records 902509:shadow:1; timing shadow
  { line: "902509:A:2", name: "Shadow: Exhaust a character you control (2 characters instead of you", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 902510 Pressed on All Sides.
  // 902510:A:1 printed: When Revealed: If the total Threat of locations controlled by players is greater than the total Threat in the staging area, raise each player's threat by 2 and immediately end the quest phase without resolving the quest.
  // records 902510:whenRevealed:1; timing whenRevealed
  { line: "902510:A:1", name: "When Revealed: If the total Threat of locations controlled by players", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 902510:A:2 printed: Shadow: Attacking enemy gets +1 Attack for each location you control.
  // records 902510:shadow:1; timing shadow
  { line: "902510:A:2", name: "Shadow: Attacking enemy gets +1 Attack for each location you control.", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },
];

if (ROWS.length > 0) cardSpecs("assault-on-osgiliath", ROWS);
else describe("assault-on-osgiliath card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
