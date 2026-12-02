// Rules: dcce.aflame, dcce.stormcaller-elite, rr.setup, rr.search, rr.forced, rr.after, rr.travel, rr.cannot, rr.damage, rr.first-player, rr.shadow-effects, rr.winning-the-game, mec109.setup, faq.additional-attacks (data/rules/entries.json).
import { describe, it } from "vitest";

import { announce, attack, cardSpecs, classFlag, damageOn, flag, reveal, resolve, resourcesOn, stat, travel, won, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for the Raid on the Grey Havens Nightmare deck (904801 to 904811): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards). `cardSpecs` runs each row again with the
// records of its line removed and fails a row that still passes. The engine tests of the deck's own verbs (excess damage on an Aflame location, the spread resources, the pooled resources of Na'asiyah, the Pillager's extra attacks) are in
// src/rules/families/aflame/nightmare.test.ts; the rows below name each line again where they check what a printed line says about who acts.
const SETUP = "904801";
const ADVANCE = "904802";
const PILLAGER = "904803";
const PYROMANIAC = "904804";
const NARELENYA = "904806";
const DAWN_STAR = "904807";
const SILVER_WING = "904808";
const TOWER = "904809";
const ASSAULT = "904810";
const INFILTRATION = "904811";
const SAHIR = "11076";
const NAASIYAH = "11078";
const DREAM_CHASER = "11039";
const PIERS = "11043";
const UMBAR = "11064";
const HARBOR = "11042";

const ROWS: readonly Row[] = [
  { line: "904801:A:2", name: "Captain Sahír cannot have attachments while in play", layout: { nightmare: SETUP, staging: [SAHIR] }, act: [], expect: flag(SAHIR, "cannotHaveAttachments") },
  { line: "904801:A:3", name: "Setup: the Dream-chaser goes back into the deck and each player searches for a different unique location, the first player's search taking the Dream-chaser", layout: { nightmare: SETUP, seats: 2, staging: [DREAM_CHASER], deck: [PIERS, NARELENYA, DAWN_STAR, "f0"] }, act: resolve(SETUP, "forced"), expect: [zone(DREAM_CHASER, "staging"), zone(NARELENYA, "staging"), zone(DAWN_STAR, "encounterDeck"), zone(PIERS, "encounterDeck")] },

  { line: "904802:A:1", name: "When Revealed: Captain Sahír and Na'asiyah join the staging area, each gets resources equal to the damage on the Dream-chaser and each other Raider gets 1", layout: { stage: ADVANCE, setAside: [SAHIR, NAASIYAH], staging: [{ code: DREAM_CHASER, damage: 3 }, UMBAR], deck: ["f0"] }, act: resolve(ADVANCE, "whenRevealed"), expect: [resourcesOn(SAHIR, 3), resourcesOn(NAASIYAH, 3), resourcesOn(UMBAR, 1)] },
  { line: "904802:B:2", name: "a Raider revealed from the encounter deck enters play with 1 resource", layout: { stage: ADVANCE, deck: ["f0"] }, act: reveal(UMBAR), expect: [zone(UMBAR, "staging"), resourcesOn(UMBAR, 1)] },
  { line: "904802:B:3", name: "with both Captain Sahír and Na'asiyah in the victory display the players win at once", layout: { stage: ADVANCE, victory: [SAHIR, NAASIYAH], deck: ["f0"] }, act: reveal("f0"), expect: won },

  { line: "904803:A:2", name: "After the players travel to an Aflame location, 1 resource on the Pillager for each damage on that location", layout: { phase: "Travel", staging: [{ code: PIERS, damage: 2 }, PILLAGER] }, act: travel(PIERS), expect: resourcesOn(PILLAGER, 2) },

  { line: "904804:A:1", name: "Corsair Pyromaniac gets +1 Threat, Attack and Defense for each resource on it", layout: { staging: [{ code: PYROMANIAC, resources: 2 }] }, act: [], expect: [stat(PYROMANIAC, "threat", 4), stat(PYROMANIAC, "attack", 4), stat(PYROMANIAC, "defense", 4)] },
  // The engine announces `placedUnder` only for a card put underneath The Havens Burn (the only host a card goes under in this scenario, families/encounter/moves.ts), so every card heard is one placed there.
  { line: "904804:A:2", name: "After a location is placed underneath The Havens Burn, 1 resource on the Pyromaniac", layout: { staging: [PYROMANIAC, HARBOR] }, act: announce("placedUnder", HARBOR, { seat: 0 }), expect: resourcesOn(PYROMANIAC, 1) },

  { line: "904806:A:2", name: "After the first player (the second seat here, not the one who holds the encounter location) plays an ally, 1 damage to Nárelenya, and none for the other player's ally", layout: { seats: 2, firstPlayer: 1, staging: [NARELENYA], hand: [{ code: "ally", seat: 1 }] }, act: [announce("played", "ally", { seat: 0 }), announce("played", "ally", { seat: 1 })], expect: damageOn(NARELENYA, 1) },
  { line: "904807:A:2", name: "After the first player (the second seat here) draws cards, 1 damage to Dawn Star, and none when the other player draws", layout: { seats: 2, firstPlayer: 1, staging: [DAWN_STAR] }, act: [announce("cardsDrawn", undefined, { seat: 0 }), announce("cardsDrawn", undefined, { seat: 1 })], expect: damageOn(DAWN_STAR, 1) },
  { line: "904808:A:2", name: "After the first player (the second seat here) attacks an enemy, 1 damage to Silver Wing, and none when the other player attacks", layout: { seats: 2, firstPlayer: 1, staging: [SILVER_WING, "f3"] }, act: [announce("enemyAttacked", "f3", { seat: 0 }), announce("enemyAttacked", "f3", { seat: 1 })], expect: damageOn(SILVER_WING, 1) },

  { line: "904809:A:2", name: "While Burning Tower is in the staging area no damage can be healed from a damaged character", layout: { staging: [TOWER], play: [{ code: "ally", seat: 0, damage: 2 }] }, act: [], expect: classFlag("ally", "cannotBeHealed") },
  { line: "904809:A:3", name: "After damage is placed on it the first player chooses X different characters (X the damage on it) and 1 damage is dealt to each, however few can be chosen", layout: { staging: [{ code: TOWER, damage: 2 }] }, act: announce("damaged", TOWER, { amount: 2 }), expect: [damageOn("dh1", 1), damageOn("dh2", 1)] },

  { line: "904810:A:1", name: "When Revealed: each player deals 2 damage to an Aflame location in play or reveals 1 encounter card", layout: { staging: [PIERS], deck: ["f0", "f0"] }, act: reveal(ASSAULT), expect: damageOn(PIERS, 2) },
  { line: "904810:A:2", name: "Shadow: the defending player deals 2 damage to an Aflame location in play", layout: { staging: [PIERS] }, act: attack("f3", { shadow: ASSAULT, undefended: true }), expect: damageOn(PIERS, 2) },

  { line: "904811:A:1", name: "When Revealed: 1 resource from each hero in play is spread over the Raiders", layout: { staging: [UMBAR], heroResources: 2 }, act: reveal(INFILTRATION), expect: resourcesOn(UMBAR, 2) },
  { line: "904811:A:2", name: "Shadow: the damage of a defended attack goes to an Aflame location in play, not to the defending character", layout: { staging: [PIERS] }, act: attack(UMBAR, { shadow: INFILTRATION }), expect: [damageOn(PIERS, 1), damageOn("dh1", 0)] },
];

if (ROWS.length > 0) cardSpecs("raid-on-the-grey-havens", ROWS);
else describe("raid-on-the-grey-havens card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
