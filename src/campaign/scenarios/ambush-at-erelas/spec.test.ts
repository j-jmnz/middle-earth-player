// Rules: alep.loot-piles, alep.looter-x, rr.forced, rr.shadow-effects, rr.travel, rr.first-player, rr.surge, rr.damage, rr.attachment-cards (data/rules/entries.json); ledger lines of Ambush at Erelas (data/printed/oaths-of-the-rohirrim.json).
import { announce, answer, attack, attachedTo, cardSpecs, count, damageOn, defend, exhausted, handCount, progressOn, resolve, window, resourcesOn, respond, revealedBy, reveal, stagingThreat, stat, threat, travel, won, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for Ambush at Erelas (oaths-of-the-rohirrim part 1): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests).
// The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points; every seat starts at threat 28. A loot pile card is a stand-in player card (c<n> an event of cost n, `ally`, `attachment`) laid under its holder with `loot`.
// What a row cannot hold (a choice the engine makes itself, a limit, a card of the box with a sphere, a reading with no printed result) is a test titled with its line id in lines.test.ts.
const GOODS = "300048";
const RINGLEADER = "300047";
const SWORDSMAN = "300049";
const SLAVER = "300050";
const BOWMAN = "300051";
const STAGE_1 = "300086";
const STAGE_2 = "300087";
const pile = (to: string, ...codes: string[]) => codes.map((code) => ({ code, to, loot: true as const }));

const ROWS: readonly Row[] = [
  // 300027 Cold from the Mountains.
  { line: "300027:A:1", name: "When Revealed: a player with 3 allies discards 1 of them", layout: { play: ["ally", "ally", "ally"] }, act: resolve("300027", "whenRevealed"), expect: count("ally", "discard", 1) },
  { line: "300027:A:1", name: "When Revealed: a player who controls more than 5 allies discards 2 of them", layout: { play: ["ally", "ally", "ally", "ally", "ally", "ally"] }, act: resolve("300027", "whenRevealed"), expect: count("ally", "discard", 2) },
  { line: "300027:A:2", name: "Shadow: the defending player exhausts a character he controls", layout: { engaged: ["f0"], deck: ["f0"] }, act: attack("f0", { shadow: "300027", undefended: true }), expect: exhausted("dh1") },

  // 300028 Exhausting Winds. A:1: the ally has 2 hit points and 1 damage, so 1 remaining; the heroes have 6.
  { line: "300028:A:1", name: "When Revealed: 1 damage to each character with more than 1 remaining hit point, the others exhaust", layout: { play: [{ code: "ally", seat: 0, damage: 1 }] }, act: resolve("300028", "whenRevealed"), expect: [damageOn("dh1", 1), damageOn("ally", 1), exhausted("ally"), exhausted("dh1", false)] },
  // A:2: the hero has 6 hit points, so it takes 5 damage.
  { line: "300028:A:2", name: "Shadow: after the attack the defender takes damage equal to its remaining hit points less 1", layout: { engaged: ["f3"], deck: ["f0"] }, act: [attack("f3", { shadow: "300028" }), defend("dh1")], expect: damageOn("dh1", 5) },

  // 300029 Tired and Hungry.
  { line: "300029:A:1", name: "Forced: after a location is explored the attached hero exhausts", layout: { staging: ["place"], attached: [{ code: "300029", to: "dh1", encounter: true }] }, act: announce("locationExplored", "place"), expect: exhausted("dh1") },
  { line: "300029:A:2", name: "When Revealed: it attaches to a ready hero", layout: {}, act: resolve("300029", "whenRevealed"), expect: attachedTo("300029", "dh1") },
  { line: "300029:A:2", name: "When Revealed: it gains surge when every hero has a copy", layout: { attached: [{ code: "300029", to: "dh1", encounter: true }, { code: "300029", to: "dh2", encounter: true }], deck: ["place"] }, act: reveal("300029"), expect: zone("place", "staging") },

  // 300030 Exposed to the Elements.
  { line: "300030:A:1", name: "Forced: at the end of the staging step cards are discarded until a treachery, which is revealed", layout: { staging: ["300030"], deck: ["f0", "treachery", "f3"] }, act: announce("stagingStepEnds", undefined, { seat: null }), expect: [count("f0", "encounterDiscard", 1), revealedBy("treachery", 0)] },

  // 300031 Old Farmhouse and 300032 Abandoned Mill.
  { line: "300031:A:1", name: "Forced: after it is explored a location is discarded from the deck and added to the staging area", layout: { staging: ["300031"], deck: ["f0", "place", "f3"] }, act: announce("leftPlay", "300031", { explored: true }), expect: [zone("place", "staging"), count("f0", "encounterDiscard", 1)] },
  { line: "300032:A:2", name: "Forced: after it is explored an enemy is discarded from the deck and added to the staging area", layout: { staging: ["300032"], deck: ["place", "f3", "f0"] }, act: announce("leftPlay", "300032", { explored: true }), expect: [zone("f3", "staging"), count("place", "encounterDiscard", 1)] },

  // 300047 Brigand Ringleader.
  { line: "300047:A:1", name: "Cannot take more than 5 damage each round", layout: { engaged: [RINGLEADER] }, act: [], expect: stat(RINGLEADER, "damageCap", 5) },
  { line: "300047:A:2", name: "Forced: at the end of the round the engaged player adds a card to the pile and heals 1 for each different cost in it", layout: { engaged: [{ code: RINGLEADER, seat: 0, damage: 4 }], deckOf: ["c1"], under: pile(RINGLEADER, "c2", "c3", "c3") }, act: announce("endOfRound", undefined, { seat: null, phase: "End of round" }), expect: [damageOn(RINGLEADER, 1), zone("c1", "under")] },

  // 300048 Plundered Goods.
  { line: "300048:A:1", name: "Adds 1 to the total Threat in the staging area for each card in its loot pile", layout: { stage: STAGE_1, staging: [GOODS], under: pile(GOODS, "c1", "c2") }, act: [], expect: stagingThreat(2) },
  { line: "300048:A:2", name: "Forced: when an enemy leaves play one card of its pile goes to the goods, one to its owner's hand and the rest are discarded", layout: { stage: STAGE_1, staging: [GOODS], engaged: [SWORDSMAN], under: pile(SWORDSMAN, "c1", "c2", "c3") }, act: announce("leftPlay", SWORDSMAN), expect: [zone("c1", "under"), handCount(1), count("c3", "discard", 1)] },

  // 300049 Pillaging Swordsman.
  { line: "300049:A:2", name: "Gets +X Attack, X the highest printed cost in its loot pile", layout: { staging: [SWORDSMAN], under: pile(SWORDSMAN, "c1", "c3") }, act: [], expect: stat(SWORDSMAN, "attack", 5) },
  { line: "300049:A:3", name: "Shadow: the top 2 cards of the defending player's deck go to the attacking enemy's loot pile", layout: { engaged: ["f0"], deck: ["f0"], deckOf: ["c1", "c2", "c3"] }, act: attack("f0", { shadow: SWORDSMAN, undefended: true }), expect: [zone("c1", "under"), zone("c2", "under"), zone("c3", "deck")] },

  // 300050 Grasping Slaver. The ally has 2 hit points (the Slaver's attack of 4 less its Defense 1 destroys it); a second row gives it more.
  { line: "300050:A:2", name: "Forced: an ally destroyed by its attack goes to its loot pile", layout: { engaged: [SLAVER], play: ["ally"], deck: ["f0"] }, act: [attack(SLAVER), defend("ally")], expect: zone("ally", "under") },
  { line: "300050:A:2", name: "Forced: an ally damaged but not destroyed by its attack goes to its loot pile", layout: { engaged: [SLAVER], play: ["ally"], deck: ["f0"], modified: [{ code: "ally", from: SLAVER, stats: [["hitPoints", 5]] }] }, act: [attack(SLAVER), defend("ally")], expect: zone("ally", "under") },
  { line: "300050:A:3", name: "Forced: after it attacks the defending player takes X damage, X the allies in its pile", layout: { engaged: [SLAVER], deck: ["f0"], under: pile(SLAVER, "ally", "ally") }, act: [attack(SLAVER), defend("dh1")], expect: damageOn("dh1", 4) },

  // 300051 Vengeful Bowman.
  { line: "300051:A:1", name: "Archery X, X the number of different card types in its loot pile", layout: { staging: [BOWMAN], under: pile(BOWMAN, "ally", "c1", "attachment", "ally") }, act: [], expect: stat(BOWMAN, "archeryBonus", 3) },
  { line: "300051:A:2", name: "X is the number of different player card types in its loot pile", layout: { staging: [BOWMAN], under: pile(BOWMAN, "ally", "ally", "attachment") }, act: [], expect: stat(BOWMAN, "archeryBonus", 2) },
  { line: "300051:A:3", name: "Shadow: if the attack deals damage, the top card of the defending player's deck goes to the attacker's loot pile", layout: { engaged: ["f3"], deck: ["f0"], deckOf: ["c1", "c2"] }, act: attack("f3", { shadow: BOWMAN, undefended: true }), expect: [zone("c1", "under"), zone("c2", "deck")] },

  // 300052 Sneaky Thief: the damage cancel is in lines.test.ts (no action of a row deals damage to an enemy).

  // 300053 Erelas Gates.
  { line: "300053:A:1", name: "Travel: each player chooses an enemy and adds the top card of their deck to its loot pile", layout: { phase: "Travel", staging: ["300053", "f3"], deckOf: ["c1", "c2"] }, act: travel("300053"), expect: [zone("c1", "under"), zone("c2", "deck")] },
  { line: "300053:A:2", name: "Shadow: the defending player raises their threat by 1 for each card in the attacking enemy's loot pile", layout: { engaged: ["f3"], deck: ["f0"], under: pile("f3", "c1", "c2") }, act: attack("f3", { shadow: "300053", undefended: true }), expect: threat(30) },

  // 300054 Crossroads.
  { line: "300054:A:1", name: "Travel: cards are discarded until an enemy, which is put into play engaged with the first player", layout: { phase: "Travel", staging: ["300054"], deck: ["treachery", "f3", "f0"] }, act: travel("300054"), expect: [zone("f3", "engaged"), count("treachery", "encounterDiscard", 1)] },
  { line: "300054:A:2", name: "Shadow: the attacking enemy gets +X Attack, X the different spheres in its loot pile (neutral is one)", layout: { engaged: ["f3"], deck: ["f0"], under: pile("f3", "c1", "c2", "ally") }, act: attack("f3", { shadow: "300054", undefended: true }), expect: damageOn("dh1", 2) },

  // 300055 Erelas Stables.
  { line: "300055:A:1", name: "Travel: an enemy engaged with a player returns to the staging area", layout: { phase: "Travel", staging: ["300055"], engaged: ["f3"] }, act: travel("300055"), expect: zone("f3", "staging") },
  { line: "300055:A:2", name: "Shadow: a non-unique attacking enemy returns to the staging area after the attack", layout: { engaged: ["f3"], deck: ["f0"] }, act: attack("f3", { shadow: "300055", undefended: true }), expect: zone("f3", "staging") },

  // 300056 Chaos in the Hills. A:2 is the line of Orc of Ered Luin (50619:A:2), copied.
  { line: "300056:A:1", name: "When Revealed: the engaged enemy with the highest engagement cost returns to the staging area", layout: { engaged: ["f0", SWORDSMAN] }, act: reveal("300056"), expect: [zone("f0", "staging"), zone(SWORDSMAN, "engaged")] },
  { line: "300056:A:1", name: "When Revealed: with no engaged enemy it gains surge", layout: { staging: ["f0"], deck: ["place"] }, act: reveal("300056"), expect: zone("place", "staging") },
  { line: "300056:A:2", name: "Shadow: after this attack the attacking enemy engages the next player and attacks", layout: { seats: 2, engaged: ["f3"], deck: ["f0"] }, act: attack("f3", { shadow: "300056", undefended: true }), expect: [damageOn("dh1", 1), damageOn("dh3", 1)] },

  // 300057 Looted Weapons.
  { line: "300057:A:1", name: "Attached to an enemy it gets +1 Threat and +1 Attack for each attachment in its loot pile", layout: { staging: ["f3"], attached: [{ code: "300057", to: "f3", encounter: true }], under: pile("f3", "attachment", "attachment", "c1") }, act: [], expect: [stat("f3", "threat", 5), stat("f3", "attack", 3)] },
  { line: "300057:A:2", name: "When Revealed: it attaches to the enemy in play with the highest engagement cost", layout: { staging: [SWORDSMAN], engaged: ["f0"] }, act: reveal("300057"), expect: attachedTo("300057", "f0") },
  { line: "300057:A:2", name: "When Revealed: with no enemy in play it gains surge", layout: { deck: ["place"] }, act: reveal("300057"), expect: zone("place", "staging") },

  // 300058 Stockpile Barricade.
  { line: "300058:A:2", name: "Each enemy gets +1 Defense for each attachment in its loot pile", layout: { staging: ["300058"], engaged: ["f0"], under: pile("f0", "attachment", "attachment", "c1") }, act: [], expect: stat("f0", "defense", 3) },
  { line: "300058:A:3", name: "Forced: after Looter resolves on an enemy with no attachment in its pile it makes an immediate attack", layout: { staging: ["300058"], engaged: ["f0"], under: pile("f0", "c1") }, act: announce("lootResolved", "f0"), expect: window("defense") },

  // 300086 Drive Them Away.
  { line: "300086:A:1", name: "Setup: each player searches the encounter deck for a different enemy and adds it to the staging area", layout: { seats: 2, deck: ["f0", "f0", "f3"] }, act: resolve("300086", "setup"), expect: [zone("f0", "staging"), zone("f3", "staging")] },
  { line: "300086:B:1", name: "Forced: after an enemy is destroyed 1 resource token is placed on the stage", layout: { stage: STAGE_1, engaged: ["f0"] }, act: announce("enemyDestroyed", "f0"), expect: resourcesOn(STAGE_1, 1) },

  // 300087 Ambush!
  { line: "300087:A:1", name: "When Revealed: the Ringleader joins the staging area and each player who is not engaged engages an enemy from the deck", layout: { stage: STAGE_2, side: "A", seats: 2, setAside: [RINGLEADER], deck: ["f0", "f3"] }, act: resolve("300087", "whenRevealed"), expect: [zone(RINGLEADER, "staging"), zone("f0", "engaged"), zone("f3", "engaged")] },
  { line: "300087:B:1", name: "Forced: an enemy added to the staging area makes engagement checks at once", layout: { stage: STAGE_2, staging: ["300052"] }, act: announce("addedToStaging", "300052"), expect: zone("300052", "engaged") },
  { line: "300087:B:2", name: "Planning Action: 5 progress come off the stage and the owner of the chosen loot pile card discards it", layout: { stage: STAGE_2, progress: 5, phase: "Planning", engaged: ["f0"], under: pile("f0", "c1") }, act: [respond(STAGE_2), answer("discard")], expect: [progressOn(STAGE_2, 0), zone("c1", "discard")] },
  { line: "300087:B:3", name: "When the Ringleader is defeated the players win the game", layout: { stage: STAGE_2, engaged: [RINGLEADER] }, act: announce("enemyDestroyed", RINGLEADER), expect: won },
];

cardSpecs("ambush-at-erelas", ROWS);
