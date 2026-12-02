// Rules: rr.shadow-effects, ltp.undefended-attack, rr.defending-player (data/rules/entries.json); ledger lines 06150:A:2, 06159:A:3, 06160:A:2.
import { describe, it } from "vitest";

import { answer, attack, cardSpecs, damageOn, deckCount, defender, endRound, exhausted, progressOn, quest, resolve, stagingThreat, stat, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for The Morgul Vale (against-the-shadow part 9): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests). Every other line is a test titled with its line id: lines-stages.test.ts (the three stages, their Captains, the Nazgûl's damage and attachments),
// lines-tower.test.ts (the Setup, To the Tower, the loss, the cards that place tokens, The White Bridge, the treacheries and the Surge), lines-bodyguard.test.ts (the Morgul Bodyguard's damage and Shadow), lines-alcaron.test.ts (Lord Alcaron) and lines-shadows.test.ts (the other Shadow lines, Murzag, Morgul Road and Morgul Vale).
// The stand-in heroes have 2 Defense and 6 hit points; Morgul Bodyguard (Attack 2) is the attacker. The tokens lie on To the Tower, in the staging area.
const TOWER = "06147";
const BODYGUARD = "06148";
const TRACKER = "06150";
const TERROR = "06159";
const DEAD_CITY = "06160";
const MURZAG = "06151";
const NAZGUL = "06153";

const ROWS: readonly Row[] = [
  // 06150:A:2 "Shadow: Attacking enemy gets +1 Attack. If undefended, place 1 progress token on To the Tower as well." Defended by a hero of Defense 2: 2 + 1 - 2 = 1 damage, and no token.
  { line: "06150:A:2", name: "Shadow: the attacking enemy gets +1 Attack when the attack is defended (2 + 1 - 2 = 1 damage) and no token is placed", layout: { staging: [TOWER] }, act: attack(BODYGUARD, { shadow: TRACKER }), expect: [damageOn("dh1", 1), progressOn(TOWER, 0)] },
  // Undefended: 2 + 1 = 3 damage on the hero, and 1 token on To the Tower as well.
  { line: "06150:A:2", name: "Shadow: an undefended attack also places 1 token on To the Tower (2 + 1 = 3 damage)", layout: { staging: [TOWER] }, act: attack(BODYGUARD, { shadow: TRACKER, undefended: true }), expect: [damageOn("dh1", 3), progressOn(TOWER, 1)] },
  // 06159:A:3 "Shadow: Attacking enemy gets +1 Attack for each progress token on To the Tower." 3 tokens: 2 + 3 - 2 = 3 damage, and 2 - 2 = 0 without the shadow card.
  { line: "06159:A:3", name: "Shadow: the attacking enemy gets +1 Attack for each token on To the Tower, counted as the shadow resolves (2 + 3 - 2 = 3 damage)", layout: { staging: [{ code: TOWER, progress: 3 }] }, act: attack(BODYGUARD, { shadow: TERROR }), expect: damageOn("dh1", 3) },
  // 06160:A:2 as 06159:A:3: 4 tokens: undefended 2 + 4 = 6 damage on the hero.
  { line: "06160:A:2", name: "Shadow: the attacking enemy gets +1 Attack for each token on To the Tower (undefended, 2 + 4 = 6 damage)", layout: { staging: [{ code: TOWER, progress: 4 }] }, act: attack(BODYGUARD, { shadow: DEAD_CITY, undefended: true }), expect: damageOn("dh1", 6) },

  // The Nightmare deck (902701 to 902709). The Captain is Murzag (Defense 2, Attack 5); the Tower's tokens lie on To the Tower in the staging area.
  // 902701:A:2 "Setup: Place 1 progress on To the Tower."
  { line: "902701:A:2", name: "Setup: 1 progress goes on To the Tower", layout: { nightmare: "902701", staging: [TOWER] }, act: resolve("902701", "setup"), expect: progressOn(TOWER, 1) },

  // 902702 Warrior of Nurn. A:1: each Captain enemy gets +1 Defense (Murzag 2 + 1; a non-Captain enemy none). A:2 and A:3: all damage is healed from each Captain enemy in play, at the end of the round and as the Shadow resolves.
  { line: "902702:A:1", name: "each Captain enemy gets +1 Defense and a non-Captain none", layout: { staging: ["902702", MURZAG, "f0"] }, act: [], expect: [stat(MURZAG, "defense", 3), stat("f0", "defense", 1)] },
  { line: "902702:A:2", name: "Forced: at the end of the round all damage is healed from each Captain enemy in play, not from another enemy", layout: { staging: ["902702"], engaged: [{ code: MURZAG, damage: 3 }, { code: "f0", damage: 2 }] }, act: endRound, expect: [damageOn(MURZAG, 0), damageOn("f0", 2)] },
  { line: "902702:A:3", name: "Shadow: all damage is healed from each Captain enemy in play at once", layout: { staging: [{ code: MURZAG, damage: 3 }] }, act: attack("f3", { shadow: "902702" }), expect: damageOn(MURZAG, 0) },

  // 902703 Orc Captor. A:1: at the end of the round, in the staging area, 1 progress goes on To the Tower; engaged it places none. A:2 (Shadow): the attacker gets +3 Defense until the end of the phase (f0 has Defense 1).
  { line: "902703:A:1", name: "Forced: at the end of the round, in the staging area, 1 progress goes on To the Tower", layout: { staging: [TOWER, "902703"] }, act: endRound, expect: progressOn(TOWER, 1) },
  { line: "902703:A:2", name: "Shadow: the attacking enemy gets +3 Defense until the end of the phase", layout: {}, act: attack("f3", { shadow: "902703" }), expect: stat("f3", "defense", 4) },

  // 902704 Sentry of the White Bridge. A:1: its Threat and Attack are the tokens on To the Tower (3). A:2 (Shadow): +1 Attack; a character the attack destroys puts 1 progress on To the Tower. Undefended, Murzag deals 5 + 1 = 6, the hero's hit points.
  { line: "902704:A:1", name: "its Threat and Attack are the progress tokens on To the Tower", layout: { staging: [{ code: TOWER, progress: 3 }, "902704"] }, act: [], expect: [stat("902704", "threat", 3), stat("902704", "attack", 3)] },
  { line: "902704:A:2", name: "Shadow: the attacking enemy gets +1 Attack (f0 1 + 1 - 2 = 0 damage, 1 + 1 undefended) and, with no character destroyed, no progress is placed", layout: { staging: [TOWER] }, act: attack("f0", { shadow: "902704", undefended: true }), expect: [damageOn("dh1", 2), progressOn(TOWER, 0)] },
  { line: "902704:A:2", name: "Shadow: a character the attack destroys puts 1 progress on To the Tower (undefended 5 + 1 = 6 damage destroys a hero)", layout: { staging: [TOWER] }, act: attack(MURZAG, { shadow: "902704", undefended: true }), expect: [zone("dh1", "discard"), progressOn(TOWER, 1)] },

  // 902705 Banks of Morgulduin. A:1: when explored, the first player deals it facedown as a shadow card to a Captain enemy. A:2 (Shadow): an attacking Captain is dealt 3 more shadow cards, another enemy none (the deck starts with the shadow card and 3 more).
  { line: "902705:A:1", name: "Forced: when it is explored it is dealt facedown as a shadow card to a Captain enemy", layout: { active: { code: "902705", progress: 2 }, staging: [MURZAG] }, act: quest("success"), expect: zone("902705", "shadow") },
  { line: "902705:A:2", name: "Shadow: an attacking Captain is dealt 3 additional shadow cards", layout: { phase: "Encounter", engaged: [MURZAG] }, act: attack(MURZAG, { shadow: "902705" }), expect: deckCount(0) },

  { line: "902705:A:2", name: "Shadow: the 3 additional shadow cards are dealt for this attack and resolve with it (each The Tower Beckons shadow places 1 progress on To the Tower)", layout: { phase: "Encounter", engaged: [MURZAG], staging: [TOWER], deck: ["902708", "902708", "902708"] }, act: attack(MURZAG, { shadow: "902705" }), expect: progressOn(TOWER, 3) },

  // 902706 Ephel Dúath. A:1: in the staging area each Captain enemy gets +2 Attack (Murzag 5 + 2; not as the active location). A:2 (Shadow): the defending player places 1 progress on To the Tower or treats the attack as undefended; an undefended attack leaves only the progress.
  { line: "902706:A:1", name: "while it is in the staging area each Captain enemy gets +2 Attack and a non-Captain none", layout: { staging: ["902706", MURZAG, "f0"] }, act: [], expect: [stat(MURZAG, "attack", 7), stat("f0", "attack", 1)] },
  { line: "902706:A:2", name: "Shadow: the defending player may place 1 progress on To the Tower and the attack stays defended", layout: { staging: [TOWER] }, act: [attack("f0", { shadow: "902706" }), answer("place")], expect: [progressOn(TOWER, 1), defender("dh1")] },
  { line: "902706:A:2", name: "Shadow: or he treats the attack as undefended (f0 deals 1 damage to the hero) and no progress is placed", layout: { staging: [TOWER] }, act: [attack("f0", { shadow: "902706" }), answer("undefended")], expect: [progressOn(TOWER, 0), damageOn("dh1", 1)] },
  { line: "902706:A:2", name: "Shadow: an attack that is undefended already cannot change by treating it so, so the progress is placed (rr.effects)", layout: { staging: [TOWER] }, act: attack("f0", { shadow: "902706", undefended: true }), expect: [progressOn(TOWER, 1), damageOn("dh1", 1)] },

  // 902707 White-flowered Fields. A:1: at the end of the round each player exhausts a hero he controls or places 1 progress on To the Tower. A:2 (Shadow): the attacker returns to the staging area after the attack.
  { line: "902707:A:1", name: "Forced: at the end of the round the player may place 1 progress on To the Tower", layout: { staging: ["902707", TOWER] }, act: [endRound, answer("token")], expect: [progressOn(TOWER, 1), exhausted("dh1", false)] },
  { line: "902707:A:1", name: "Forced: or exhaust a hero he controls and place none", layout: { staging: ["902707", TOWER] }, act: [endRound, answer("exhaust")], expect: [progressOn(TOWER, 0), exhausted("dh1")] },
  { line: "902707:A:2", name: "Shadow: the attacking enemy returns to the staging area after the attack", layout: { phase: "Encounter" }, act: attack("f0", { shadow: "902707" }), expect: zone("f0", "staging") },

  // 902708 The Tower Beckons. A:1: 1 progress goes on To the Tower, then the staging area's total Threat grows by the tokens there (f3 has Threat 3, 1 token). A:2 (Shadow): 1 progress.
  { line: "902708:A:1", name: "When Revealed: 1 progress goes on To the Tower and the total Threat in the staging area grows by the tokens there", layout: { staging: [TOWER, "f3"] }, act: resolve("902708", "whenRevealed"), expect: [progressOn(TOWER, 1), stagingThreat(4)] },
  { line: "902708:A:2", name: "Shadow: 1 progress goes on To the Tower", layout: { staging: [TOWER], phase: "Encounter" }, act: attack("f0", { shadow: "902708" }), expect: progressOn(TOWER, 1) },

  // 902709 Noxious Fumes. A:1: 1 progress goes on To the Tower, then each player assigns damage among his heroes equal to the tokens there (1). A:2 (Shadow): a character the attack destroys puts 1 progress on To the Tower.
  { line: "902709:A:1", name: "When Revealed: 1 progress goes on To the Tower and each player assigns that many damage among his heroes", layout: { staging: [TOWER] }, act: resolve("902709", "whenRevealed"), expect: [progressOn(TOWER, 1), damageOn("dh1", 1)] },
  { line: "902709:A:2", name: "Shadow: a character the attack destroys puts 1 progress on To the Tower (undefended 5 damage destroys nothing; the Nazgul's 7 destroys a hero)", layout: { staging: [TOWER] }, act: attack(NAZGUL, { shadow: "902709", undefended: true }), expect: [zone("dh1", "discard"), progressOn(TOWER, 1)] },
];

if (ROWS.length > 0) cardSpecs("the-morgul-vale", ROWS);
else describe("the-morgul-vale card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
