// Rules: rr.shadow-effects, ltp.undefended-attack, rr.defending-player (data/rules/entries.json); ledger line 06120:A:2.
import { describe, it } from "vitest";

import { announce, answer, attack, cardSpecs, committed, count, damageOn, endPhase, notWon, quest, resolve, stat, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for The Blood of Gondor (against-the-shadow part 8): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests). Every other line is a test titled with its line id in lines-allies.test.ts (the two objective allies), lines-take.test.ts (each way a hidden card is
// taken), lines-turn.test.ts (the Setup, the combat choice, Captured! and the turn at 5), lines-lying.test.ts (Lying in Wait and the hidden information), lines-attacks.test.ts (Brutal Uruk, Mordor Looms, Orc Ambusher) and lines-places.test.ts (the locations, the totals, Conflict at the Crossroads and the win) and lines-nightmare.test.ts (the Nightmare cards a row cannot show).
// The stand-in heroes have 2 Defense and 6 hit points; Brutal Uruk (Attack 4) and Evil Crow (Attack 1) are the attackers.
const AMBUSHER = "06120";
const URUK = "06121";
const CROW = "06122";
const CROSSROADS = "06123";
const NUMENOREAN = "902602";
const TRICKSTER = "902603";
const MARKSMAN = "902604";

const ROWS: readonly Row[] = [
  // 06120:A:2 "Shadow: Attacking enemy gets +1 Attack. (+3 Attack instead if undefended.)" Brutal Uruk (4) defended by a hero of Defense 2: 4 + 1 - 2 = 3 damage, and 2 without the shadow card.
  { line: "06120:A:2", name: "Shadow: the attacking enemy gets +1 Attack when the attack is defended (4 + 1 - 2 = 3 damage)", act: attack(URUK, { shadow: AMBUSHER }), expect: damageOn("dh1", 3) },
  // Evil Crow (1) undefended: +3 instead of +1, a total of +3 and not +4: 1 + 3 = 4 damage on the hero, and 1 without the shadow card.
  { line: "06120:A:2", name: "Shadow: the attacking enemy gets +3 Attack instead when the attack is undefended (1 + 3 = 4 damage, not 5)", act: attack(CROW, { shadow: AMBUSHER, undefended: true }), expect: damageOn("dh1", 4) },

  // The Nightmare deck (902601 to 902608). Hidden cards are set aside facedown in a play area; the stand-in enemies f0 and f3 are the cards taken and turned. What a row cannot show (the damage that would destroy Orc Trickster, the Archery total, the empty piles, the treachery turned) is a test in lines-nightmare.test.ts.
  // 902601:A:2 "Setup: Each player takes 1 hidden card." Two players: each takes the card on top of the encounter deck.
  { line: "902601:A:2", name: "Setup: each player takes 1 hidden card", layout: { seats: 2, nightmare: "902601", deck: ["f0", "f3"] }, act: resolve("902601", "setup"), expect: [zone("f0", "setAside"), zone("f3", "setAside")] },
  // 902601:A:3 "The players cannot win the game unless The Crossroads and Black Numenorean are in the victory display." On the last stage (15 quest points, 14 progress) a successful quest does not defeat it while either is missing.
  { line: "902601:A:3", name: "the stage is not defeated while The Crossroads is not in the victory display", layout: { nightmare: "902601", stage: "06118", progress: 14, victory: [NUMENOREAN] }, act: quest("success"), expect: notWon },
  { line: "902601:A:3", name: "the stage is not defeated while Black Numenorean is not in the victory display", layout: { nightmare: "902601", stage: "06118", progress: 14, victory: [CROSSROADS] }, act: quest("success"), expect: notWon },

  // 902602 Black Numenorean. A:1: its Threat is the hidden cards in all play areas (2). A:2: when it engages a player he turns each hidden card in his play area faceup (f3 engages). A:3 is a test in lines-nightmare.test.ts (the threat each player raises by his own hidden cards).
  { line: "902602:A:1", name: "its Threat is the number of hidden cards in the game", layout: { staging: [NUMENOREAN], hidden: ["f0", "f0"] }, act: [], expect: stat(NUMENOREAN, "threat", 2) },
  { line: "902602:A:2", name: "Forced: when it engages a player he turns each hidden card in his play area faceup (the enemy engages him)", layout: { engaged: [NUMENOREAN], hidden: ["f3"] }, act: announce("engaged", NUMENOREAN), expect: zone("f3", "engaged") },

  // 902603 Orc Trickster. A:1: after it is turned faceup as a hidden card it attacks the engaged player at once (Attack 3, undefended).
  { line: "902603:A:1", name: "Forced: after it is turned faceup as a hidden card it makes an immediate attack against the engaged player", layout: { engaged: [NUMENOREAN], hidden: [TRICKSTER] }, act: [announce("engaged", NUMENOREAN), endPhase], expect: damageOn("dh1", 3) },

  // 902604 Uruk Marksman. A:2: after it is turned faceup as a hidden card, 3 damage goes to a character the engaged player controls and it returns to the staging area.
  { line: "902604:A:2", name: "Forced: after it is turned faceup as a hidden card, 3 damage goes to a character the engaged player controls and it returns to the staging area", layout: { engaged: [NUMENOREAN], hidden: [MARKSMAN] }, act: announce("engaged", NUMENOREAN), expect: [damageOn("dh1", 3), zone(MARKSMAN, "staging")] },

  // 902606 Mountains of Shadow. A:1: while it is the active location, after a player turns 1 or more hidden cards faceup he takes 1 hidden card. A:2 (Shadow): the defending player takes 2 hidden cards, or the attack is considered undefended (f3 deals 1 undefended).
  { line: "902606:A:1", name: "Forced: while it is the active location, a player who turned hidden cards faceup takes 1 hidden card", layout: { active: "902606", deck: ["f3"] }, act: announce("hiddenCardsTurned"), expect: zone("f3", "setAside") },
  { line: "902606:A:2", name: "Shadow: the defending player may take 2 hidden cards", layout: { stage: "06118" }, act: [attack("f3", { shadow: "902606" }), answer("take")], expect: count("f0", "setAside", 2) },
  { line: "902606:A:2", name: "Shadow: or the attack is considered undefended (f3 deals 1 damage to the hero)", layout: { stage: "06118" }, act: [attack("f3", { shadow: "902606" }), answer("undefended")], expect: damageOn("dh1", 1) },

  // 902607 Surrounded by Shadow. A:2: each player takes 1 hidden card for each hero he controls that is committed to the quest, or removes 1 of his heroes from the quest for each hidden card he holds.
  { line: "902607:A:2", name: "When Revealed: the player takes a hidden card for each hero he controls that is committed to the quest", layout: { committed: ["dh1", "dh2"], deck: ["f0", "f0", "f0"] }, act: resolve("902607", "whenRevealed"), expect: count("f0", "setAside", 2) },
  { line: "902607:A:2", name: "When Revealed: or he removes 1 hero from the quest for each hidden card he holds", layout: { committed: ["dh1", "dh2"], hidden: ["f0"] }, act: [resolve("902607", "whenRevealed"), answer("remove")], expect: committed("dh1", false) },

  // 902608 Sudden Onslaught. A:1: each player turns each hidden card faceup, then takes as many as he turned (f3 engages; 1 card taken). A:2 (Shadow): the defending player takes 1 hidden card, then turns 1 hidden card (the card taken, f3, engages).
  { line: "902608:A:1", name: "When Revealed: each player turns each hidden card faceup and then takes as many hidden cards as he turned", layout: { hidden: ["f3"], deck: ["f0", "f0"] }, act: resolve("902608", "whenRevealed"), expect: [zone("f3", "engaged"), count("f0", "setAside", 1)] },
  { line: "902608:A:2", name: "Shadow: the defending player takes 1 hidden card, then turns 1 hidden card faceup", layout: { deck: ["f3", "f0", "f0"] }, act: attack("f0", { shadow: "902608" }), expect: zone("f3", "engaged") },
];

if (ROWS.length > 0) cardSpecs("the-blood-of-gondor", ROWS);
else describe("the-blood-of-gondor card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
