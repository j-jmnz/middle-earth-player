// Rules: rr.shadow-effects, ltp.undefended-attack, rr.defending-player (data/rules/entries.json); ledger line 06120:A:2.
import { describe, it } from "vitest";

import { attack, cardSpecs, damageOn, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for The Blood of Gondor (against-the-shadow part 8): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests). Every other line is a test titled with its line id in lines-allies.test.ts (the two objective allies), lines-take.test.ts (each way a hidden card is
// taken), lines-turn.test.ts (the Setup, the combat choice, Captured! and the turn at 5), lines-lying.test.ts (Lying in Wait and the hidden information), lines-attacks.test.ts (Brutal Uruk, Mordor Looms, Orc Ambusher) and lines-places.test.ts (the locations, the totals, Conflict at the Crossroads and the win).
// The stand-in heroes have 2 Defense and 6 hit points; Brutal Uruk (Attack 4) and Evil Crow (Attack 1) are the attackers.
const AMBUSHER = "06120";
const URUK = "06121";
const CROW = "06122";

const ROWS: readonly Row[] = [
  // 06120:A:2 "Shadow: Attacking enemy gets +1 Attack. (+3 Attack instead if undefended.)" Brutal Uruk (4) defended by a hero of Defense 2: 4 + 1 - 2 = 3 damage, and 2 without the shadow card.
  { line: "06120:A:2", name: "Shadow: the attacking enemy gets +1 Attack when the attack is defended (4 + 1 - 2 = 3 damage)", act: attack(URUK, { shadow: AMBUSHER }), expect: damageOn("dh1", 3) },
  // Evil Crow (1) undefended: +3 instead of +1, a total of +3 and not +4: 1 + 3 = 4 damage on the hero, and 1 without the shadow card.
  { line: "06120:A:2", name: "Shadow: the attacking enemy gets +3 Attack instead when the attack is undefended (1 + 3 = 4 damage, not 5)", act: attack(CROW, { shadow: AMBUSHER, undefended: true }), expect: damageOn("dh1", 4) },

  // 902601 The Blood of Gondor Nightmare.
  // 902601:A:2 printed: Setup: Each player takes 1 hidden card.
  // records 902601:setup:1; timing setup
  { line: "902601:A:2", name: "Setup: Each player takes 1 hidden card.", todo: "write the row from the printed line (1 record, timing setup)", layout: {}, act: [], expect: [] },
  // 902601:A:3 printed: The players cannot win the game unless The Crossroads and Black Númenorean are in the victory display.
  // records 902601:constant:1, 902601:constant:2; timing constant
  { line: "902601:A:3", name: "The players cannot win the game unless The Crossroads and Black", todo: "write the row from the printed line (2 records, timing constant)", layout: {}, act: [], expect: [] },

  // 902602 Black Númenorean.
  // 902602:A:1 printed: X is the total number of hidden cards in the game.
  // records 902602:constant:1; timing constant
  { line: "902602:A:1", name: "X is the total number of hidden cards in the game.", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 902602:A:2 printed: Forced: When Black Númenorean engages you, turn all hidden cards in your play area faceup.
  // records 902602:forced:1; timing forced
  { line: "902602:A:2", name: "Forced: When Black Númenorean engages you, turn all hidden cards in", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },
  // 902602:A:3 printed: Forced: At the end of the round, each player must raise his threat by 1 for each hidden card in his play area.
  // records 902602:forced:2; timing forced
  { line: "902602:A:3", name: "Forced: At the end of the round, each player must raise his threat by", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },

  // 902603 Orc Trickster.
  // 902603:A:1 printed: Forced: After Orc Trickster is turned faceup as a hidden card, it makes an immediate attack against the engaged player.
  // records 902603:forced:1; timing forced
  { line: "902603:A:1", name: "Forced: After Orc Trickster is turned faceup as a hidden card, it", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },
  // 902603:A:2 printed: Forced: When Orc Trickster would be damaged, a random player takes it facedown as a hidden card in his play area instead.
  // records 902603:forced:2; timing forced
  { line: "902603:A:2", name: "Forced: When Orc Trickster would be damaged, a random player takes it", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },

  // 902604 Uruk Marksman.
  // 902604:A:2 printed: Forced: After Uruk Marksman is turned faceup as a hidden card, deal 3 damage to a character controlled by the engaged player and return Uruk Marksman to the staging area.
  // records 902604:forced:1; timing forced
  { line: "902604:A:2", name: "Forced: After Uruk Marksman is turned faceup as a hidden card, deal 3", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },

  // 902605 Edge of Ithilien.
  // 902605:A:1 printed: Archery X.
  // records 902605:constant:1; timing constant
  { line: "902605:A:1", name: "Archery X.", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 902605:A:3 printed: Shadow: Turn 1 hidden card in your play area faceup. If it is a treachery card, attacking enemy makes an additional attack after this one.
  // records 902605:shadow:1; timing shadow
  { line: "902605:A:3", name: "Shadow: Turn 1 hidden card in your play area faceup. If it is a", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 902606 Mountains of Shadow.
  // 902606:A:1 printed: While Mountains of Shadow is the active location, it gains: 'Forced: After you turn 1 or more hidden cards faceup, take 1 hidden card.'
  // records 902606:forced:1; timing forced
  { line: "902606:A:1", name: "While Mountains of Shadow is the active location, it gains: 'Forced", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },
  // 902606:A:2 printed: Shadow: Either take 2 hidden cards, or this attack is considered undefended.
  // records 902606:shadow:1; timing shadow
  { line: "902606:A:2", name: "Shadow: Either take 2 hidden cards, or this attack is considered", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 902607 Surrounded by Shadow.
  // 902607:A:2 printed: When Revealed: Each player must either take 1 hidden card for each questing hero he controls, or remove one hero he controls from the quest for each hidden card in his play area.
  // records 902607:whenRevealed:1; timing whenRevealed
  { line: "902607:A:2", name: "When Revealed: Each player must either take 1 hidden card for each", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },

  // 902608 Sudden Onslaught.
  // 902608:A:1 printed: When Revealed: Each player turns each hidden card in his play area faceup. Each player then takes hidden cards equal to the number of hidden cards he just turned faceup.
  // records 902608:whenRevealed:1; timing whenRevealed
  { line: "902608:A:1", name: "When Revealed: Each player turns each hidden card in his play area", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 902608:A:2 printed: Shadow: Take 1 hidden card. Then, turn 1 hidden card in your play area faceup.
  // records 902608:shadow:1; timing shadow
  { line: "902608:A:2", name: "Shadow: Take 1 hidden card. Then, turn 1 hidden card in your play area", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },
];

if (ROWS.length > 0) cardSpecs("the-blood-of-gondor", ROWS);
else describe("the-blood-of-gondor card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
