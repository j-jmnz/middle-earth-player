// Rules: ats.cair-andros-location-damage, hon.archery, rr.damage, rr.defending-player, rr.shadow-effects, rr.forced, rr.cost, rr.discard-pile-and-victory-display, rr.victory, rr.step-6-4-2, rr.step-6-4-3 (data/rules/entries.json).
import { describe, it } from "vitest";

import { announce, answer, attack, cardSpecs, count, damageOn, deckCount, defend, exhausted, flag, resolve, stat, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for the Siege of Cair Andros Nightmare deck (902101 to 902108): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests). The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points and
// are Tactics; every seat starts at threat 28. A row sits on stage 2 (05073), so no undefended damage is sent to a location. The Battleground locations are The Citadel 05033 (removed at 11 damage), The Approach 05034 (7) and The Banks 05035 (3).
// What a row cannot say is a test in nightmare-lines.test.ts titled with the line id.
const CITADEL = "05033";
const APPROACH = "05034";
const BANKS = "05035";
const VANGUARD = "05058";
const STAGE = "05073";
const SETUP = "902101";
const SABOTEUR = "902103";
const RAVAGER = "902104";
const COURTYARD = "902105";
const WALLS = "902106";
const WHARF = "902107";

const ROWS: readonly Row[] = [
  { line: "902101:A:2", name: "Setup: until the end of the game player cards in the victory display count no victory points (the table holds the flag)", layout: { stage: STAGE, nightmare: SETUP }, act: resolve(SETUP, "setup"), expect: [flag("table", "playerVictoryIgnored")] },
  { line: "902102:A:2", name: "While Southron Mounted Archer is in play the table lets archery damage go to Battleground locations", layout: { stage: STAGE, staging: ["902102"] }, act: [], expect: [flag("table", "archeryToBattleground")] },
  { line: "902103:A:1", name: "Forced: the damage of Orc Saboteur's attack goes on the Battleground location in play (5 - 2 = 3), not on the defender", layout: { stage: STAGE, staging: [CITADEL] }, act: attack(SABOTEUR), expect: [damageOn(CITADEL, 3), damageOn("dh1", 0)] },
  { line: "902103:A:1", name: "Forced: the defending player names the Battleground location (The Banks, in the active slot, over The Citadel)", layout: { stage: STAGE, staging: [CITADEL, BANKS] }, act: [attack(SABOTEUR), answer(BANKS)], expect: [zone(BANKS, "removed"), damageOn(CITADEL, 0), damageOn("dh1", 0)] },
  { line: "902103:A:2", name: "Shadow: when the attack destroys a character the defending player deals 2 damage to a Battleground location", layout: { stage: STAGE, staging: [CITADEL], play: ["ally"] }, act: [attack(VANGUARD, { shadow: SABOTEUR }), defend("ally")], expect: [zone("ally", "discard"), damageOn(CITADEL, 2)] },
  { line: "902104:A:1", name: "Forced: dealt a shadow card, Orc Ravager gets +2 Defense until the end of the phase (printed 1)", layout: { stage: STAGE, engaged: [RAVAGER] }, act: announce("shadowDealtTo", RAVAGER), expect: stat(RAVAGER, "defense", 3) },
  { line: "902104:A:2", name: "Shadow: the defending player exhausts a ready character and the attacker is dealt another shadow card", layout: { stage: STAGE }, act: [attack("f3", { shadow: RAVAGER, undefended: true }), answer("dh1")], expect: [exhausted("dh1"), deckCount(2)] },
  { line: "902105:A:1", name: "Forced: at 5 damage Besieged Courtyard is discarded and every ready character is exhausted", layout: { stage: STAGE, staging: [{ code: COURTYARD, damage: 5 }] }, act: announce("damaged", COURTYARD, { amount: 1 }), expect: [zone(COURTYARD, "encounterDiscard"), exhausted("dh1"), exhausted("dh2")] },
  { line: "902105:A:2", name: "Shadow: the defending player chooses the additional attack (a shadow card is dealt for it)", layout: { stage: STAGE, staging: [CITADEL] }, act: [attack("f3", { shadow: COURTYARD, undefended: true }), answer("attack")], expect: [deckCount(2), damageOn(CITADEL, 0)] },
  { line: "902105:A:2", name: "Shadow: or 10 damage goes to a Battleground location", layout: { stage: STAGE, staging: [CITADEL] }, act: [attack("f3", { shadow: COURTYARD, undefended: true }), answer("damage")], expect: [damageOn(CITADEL, 10)] },
  { line: "902106:A:1", name: "Forced: at 4 damage Walls of Cair Andros is discarded and each player assigns 4 damage among his characters (dh1 each time)", layout: { stage: STAGE, staging: [{ code: WALLS, damage: 4 }] }, act: announce("damaged", WALLS, { amount: 1 }), expect: [zone(WALLS, "encounterDiscard"), damageOn("dh1", 4)] },
  { line: "902106:A:2", name: "Shadow: +X Attack, X the damage on the active location (2): 1 + 2 = 3", layout: { stage: STAGE, active: { code: CITADEL, damage: 2 } }, act: attack("f3", { shadow: WALLS, undefended: true }), expect: [damageOn("dh1", 3)] },
  { line: "902107:A:1", name: "Forced: at 6 damage Anduin Wharf is discarded and the first player reveals 2 cards from the encounter deck", layout: { stage: STAGE, staging: [{ code: WHARF, damage: 6 }], deck: ["f3", "f3", "f3"] }, act: announce("damaged", WHARF, { amount: 1 }), expect: [zone(WHARF, "encounterDiscard"), count("f3", "staging", 2), deckCount(1)] },
  { line: "902108:A:2", name: "When Revealed: each enemy in play is dealt 2 shadow cards, then each Battleground location takes 2 damage", layout: { stage: STAGE, staging: [CITADEL, APPROACH, "f3"], engaged: [{ code: "f0", seat: 0 }], deck: ["f0", "f0", "f0", "f0", "f0", "f0"] }, act: resolve("902108", "whenRevealed"), expect: [damageOn(CITADEL, 2), damageOn(APPROACH, 2), deckCount(2)] },
  { line: "902108:A:3", name: "Shadow: the defending player discards an attachment he controls", layout: { stage: STAGE, attached: [{ code: "attachment", to: "dh1" }] }, act: attack("f3", { shadow: "902108", undefended: true }), expect: [count("attachment", "discard", 1)] },
];

if (ROWS.length > 0) cardSpecs("the-siege-of-cair-andros", ROWS);
else describe("the-siege-of-cair-andros nightmare card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
