// Rules: rr.constant-ability, rr.cannot, rr.forced, rr.shadow-effects, rr.reveal, rr.engaged, rr.immune, rr.first-player, rr.victory, rr.cancel (data/rules/entries.json); ledger lines of Mustering of the Rohirrim (data/printed/oaths-of-the-rohirrim.json).
import { announce, answer, attachedTo, attack, cardSpecs, count, damageOn, defend, exhausted, flag, handCount, offers, progressOn, quest, resolve, respond, reveal, revealedBy, stat, threat, travel, window, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for Mustering of the Rohirrim (oaths-of-the-rohirrim part 5): one row for each record whose behaviour a game moment can show in a few actions (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests).
// The stand-in heroes dh1 and dh2 belong to the first seat, dh3 to the second; every seat starts at threat 28 and has 6 hit points, Defense 2 and Willpower 2. `f0` and `f3` are plain enemies of Threat 0 and 3, Attack 1; Massing at the Isen is 305168.
// What a row cannot hold (a second use, a choice of the first player, a duration, the order of two effects, a false case, the Setup, a whole stage, a card type) is a test titled with its line id in the files beside this one.
const MASSING = "305168";
const ROWS: readonly Row[] = [
  // 305155 Raven Clan Warchief.
  { line: "305155:A:1", name: "no attachments can be played on it", layout: { staging: ["305155"] }, act: [], expect: flag("305155", "cannotHaveAttachments") },
  { line: "305155:A:2", name: "Forced: when he attacks a token goes on Massing at the Isen", layout: { staging: [MASSING], engaged: ["305155"] }, act: attack("305155", { undefended: true }), expect: damageOn(MASSING, 1) },
  { line: "305155:A:3", name: "Forced: when he is defeated he and the encounter discard pile are shuffled into the encounter deck", layout: { staging: ["305155"], discard: ["f0", "f3"] }, act: announce("enemyDestroyed", "305155", { subject: "305155" }), expect: [count("305155", "encounterDeck", 1), count("f0", "encounterDeck", 1), count("f3", "encounterDeck", 1)] },

  // 305156 The Far Bank.
  { line: "305156:A:1", name: "the players cannot travel to it", layout: { stage: "305181", phase: "Travel", staging: ["305156"] }, act: [], expect: offers("Travel", undefined, false) },
  { line: "305156:A:2", name: "an enemy in play, staged or engaged, gets +5 engagement cost", layout: { stage: "305181", staging: ["305156", "f3"], engaged: ["f0"] }, act: [], expect: [stat("f3", "engagementCost", 55), stat("f0", "engagementCost", 55)] },
  { line: "305156:A:3", name: "Forced: after a player optionally engages an enemy it makes an immediate attack against them", layout: { stage: "305181", staging: ["305156"], engaged: ["f3"] }, act: announce("optionallyEngaged", "f3", { subject: "f3" }), expect: window("defense") },

  // 305157 Bitter Betrayal, 305158 Coup, 305159 Scattered to the Winds: nothing cancels them and each goes to the victory display.
  { line: "305157:A:1", name: "When Revealed: the highest cost ally makes an immediate attack against its controller as an enemy, in the staging area, and the defender is asked (the moments of the Massing treacheries play it through)", layout: { stage: "305181", deck: ["f0", "f0"], play: ["ally"] }, act: reveal("305157"), expect: [zone("ally", "staging"), window("defense")] },
  { line: "305158:A:1", name: "When Revealed: each player either raises their threat by 6, or discards a hero", layout: { stage: "305181", deck: ["305158"] }, act: [reveal("305158"), answer("threat")], expect: [threat(34), zone("305158", "victory")] },
  { line: "305158:A:1", name: "When Revealed: the player who discards a hero keeps their threat", layout: { stage: "305181", deck: ["305158"] }, act: [reveal("305158"), answer("discard"), answer("dh1")], expect: [threat(28), zone("dh1", "discard")] },
  { line: "305159:A:1", name: "When Revealed: each player shuffles half of their allies, rounded up, into their deck", layout: { stage: "305181", deck: ["305159"], play: ["ally", "ally", "ally"] }, act: reveal("305159"), expect: [count("ally", "deck", 2), count("ally", "play", 1), zone("305159", "victory")] },
  { line: "305158:A:1", name: "When Revealed: a player with one hero may discard it, and the threat of that player stays", layout: { stage: "305181", seats: 2, deck: ["305158"] }, act: [reveal("305158"), answer("threat"), answer("discard")], expect: [zone("dh3", "discard"), threat(34, 0), threat(28, 1), zone("305158", "victory")] },
  { line: "305159:A:1", name: "When Revealed: with two players each shuffles half of their own allies, rounded up (2 of 3 allies and 1 of 2)", layout: { stage: "305181", seats: 2, deck: ["305159"], play: ["ally", "ally", "ally", { code: "ally", seat: 1 }, { code: "ally", seat: 1 }] }, act: reveal("305159"), expect: [count("ally", "deck", 3), count("ally", "play", 2), zone("305159", "victory")] },

  // 305160 Orc-host Remnant.
  { line: "305160:A:1", name: "its Threat and its Attack are the damage tokens on it, it takes no attachment, and only the engaged player declares attackers or defenders against it", layout: { stage: "305181", engaged: [{ code: "305160", damage: 3 }] }, act: [], expect: [stat("305160", "attack", 3), flag("305160", "cannotHaveAttachments"), flag("305160", "attackOnlyByEngaged"), flag("305160", "defendOnlyByEngaged")] },
  { line: "305160:A:2", name: "Forced: after it takes any damage it returns to the staging area, keeping the damage", layout: { stage: "305181", engaged: [{ code: "305160", damage: 2 }] }, act: announce("damaged", "305160", { subject: "305160" }), expect: [zone("305160", "staging"), damageOn("305160", 2)] },

  // 305161 Curuwyn, 305162 Felberen, 305163 Smeóhbrand: the Assassins of the encounter phase.
  { line: "305161:A:1", name: "Forced: at the beginning of the encounter phase he engages the player with the highest threat", layout: { stage: "305181", phase: "Encounter", seats: 2, staging: ["305161"], threat: [28, 33] }, act: announce("beginningOfPhase"), expect: zone("305161", "engaged") },
  { line: "305161:A:2", name: "Forced: after he attacks the defending player raises their threat by 4", layout: { stage: "305181", staging: [MASSING], engaged: ["305161"] }, act: [attack("305161", { undefended: true }), answer("threat")], expect: [threat(32), damageOn(MASSING, 0)] },
  { line: "305161:A:2", name: "Forced: after he attacks the defending player places a token on Massing at the Isen instead", layout: { stage: "305181", staging: [MASSING], engaged: ["305161"] }, act: [attack("305161", { undefended: true }), answer("token")], expect: [threat(28), damageOn(MASSING, 1)] },
  { line: "305162:A:1", name: "Forced: at the beginning of the encounter phase he engages the player with the most cards in hand", layout: { stage: "305181", phase: "Encounter", seats: 2, staging: ["305162"], hand: [{ code: "event", seat: 1 }, { code: "event", seat: 1 }] }, act: announce("beginningOfPhase"), expect: zone("305162", "engaged") },
  { line: "305162:A:2", name: "Forced: after he attacks the defending player discards their hand", layout: { stage: "305181", staging: [MASSING], engaged: ["305162"], hand: ["event", "event"] }, act: [attack("305162", { undefended: true }), answer("discard")], expect: [handCount(0), damageOn(MASSING, 0)] },
  { line: "305162:A:2", name: "Forced: after he attacks the defending player places a token on Massing at the Isen and keeps their hand", layout: { stage: "305181", staging: [MASSING], engaged: ["305162"], hand: ["event", "event"] }, act: [attack("305162", { undefended: true }), answer("token")], expect: [handCount(2), damageOn(MASSING, 1)] },
  { line: "305163:A:1", name: "Forced: at the beginning of the encounter phase he engages the player who controls the fewest characters", layout: { stage: "305181", phase: "Encounter", seats: 2, staging: ["305163"], play: [{ code: "ally", seat: 0 }] }, act: announce("beginningOfPhase"), expect: zone("305163", "engaged") },
  { line: "305163:A:2", name: "Forced: after his first attack each round he makes an additional attack (two attacks of 4 against 6 hit points)", layout: { stage: "305181", staging: [MASSING], engaged: ["305163"] }, act: [attack("305163", { undefended: true }), answer("attack")], expect: zone("dh1", "discard") },
  { line: "305163:A:2", name: "the engaged player places a token on Massing at the Isen to cancel the additional attack", layout: { stage: "305181", staging: [MASSING], engaged: ["305163"] }, act: [attack("305163", { undefended: true }), answer("token")], expect: [damageOn(MASSING, 1), damageOn("dh1", 4)] },

  // 305164 Írensaga.
  { line: "305164:A:2", name: "it gets +2 Per Player quest points", layout: { stage: "305181", staging: ["305164"] }, act: [], expect: stat("305164", "questPoints", 10) },
  { line: "305164:A:2", name: "while it is the active location the players cannot play allies", layout: { stage: "305181", phase: "Planning", active: "305164", hand: ["ally"], heroResources: 3 }, act: [], expect: offers("PlayCard", "ally", false) },
  { line: "305164:A:3", name: "Forced: at the end of the round, in the staging area, a token goes on Massing at the Isen", layout: { stage: "305181", staging: ["305164", MASSING] }, act: announce("endOfRound"), expect: damageOn(MASSING, 2) },

  // 305165 Assassin at Edoras (side A).
  { line: "305165:A:1", name: "When Revealed: the first player adds a set-aside Assassin to the staging area, not revealed, and each other player reveals an encounter card", layout: { stage: "305180", seats: 2, deck: ["f0"], staging: ["305165"], setAside: ["305162"] }, act: resolve("305165", "whenRevealed"), expect: [zone("305162", "staging"), revealedBy("f0", 1)] },
  { line: "305165:A:2", name: "Assassin enemies are immune to player card effects, and cannot take damage while it has remaining quest points", layout: { stage: "305180", staging: ["305165", "305161"] }, act: [], expect: [flag("305161", "immuneToPlayerCards"), flag("305161", "cannotTakeDamage")] },
  { line: "305165:A:2", name: "with 6 progress on it the Assassins can take damage again", layout: { stage: "305180", staging: [{ code: "305165", progress: 6 }, "305161"] }, act: [], expect: [flag("305161", "immuneToPlayerCards"), flag("305161", "cannotTakeDamage", false)] },

  // 305166 Road to Ruin (side A).
  { line: "305166:A:1", name: "When Revealed: the first player adds Orc-host Remnant to the staging area and deals 4 damage to it, and each other player reveals an encounter card", layout: { stage: "305180", seats: 2, deck: ["f0"], staging: ["305166"], setAside: ["305160"] }, act: resolve("305166", "whenRevealed"), expect: [zone("305160", "staging"), damageOn("305160", 4), revealedBy("f0", 1)] },
  { line: "305166:A:2", name: "Forced: at the end of the round 1 damage is dealt to Orc-host Remnant", layout: { stage: "305180", staging: ["305166", { code: "305160", damage: 4 }] }, act: announce("endOfRound"), expect: damageOn("305160", 5) },

  // 305167 Winter in Westemnet (side A).
  { line: "305167:A:1", name: "When Revealed: the first player adds Írensaga to the staging area, and each other player reveals an encounter card", layout: { stage: "305180", seats: 2, deck: ["f0"], staging: ["305167"], setAside: ["305164"] }, act: resolve("305167", "whenRevealed"), expect: [zone("305164", "staging"), revealedBy("f0", 1)] },
  { line: "305167:A:2", name: "enemies get +1 Threat and no engagement checks are made", layout: { stage: "305180", staging: ["305167", "f3"] }, act: [], expect: [stat("f3", "threat", 4), flag("table", "noEngagementChecks")] },

  // 305168 Massing at the Isen, 305169 Deeping-stream, 305171 Pernicious Plotter: the tokens that come at the end of the round.
  { line: "305168:A:1", name: "Forced: at the end of the round a token goes on it", layout: { stage: "305181", staging: [MASSING] }, act: announce("endOfRound"), expect: damageOn(MASSING, 1) },
  { line: "305169:A:1", name: "it gets +3 Per Player quest points", layout: { stage: "305181", active: "305169" }, act: [], expect: stat("305169", "questPoints", 4) },
  { line: "305169:A:2", name: "Forced: at the end of the round a token goes on Massing at the Isen, wherever it lies", layout: { stage: "305181", active: "305169", staging: [MASSING] }, act: announce("endOfRound"), expect: damageOn(MASSING, 2) },

  // 305170 Aldburg Provocateur, 305171 Pernicious Plotter, 305172 Sniveling Courtier, 305173 Spiteful Hunter, 305174 Raven Clan Sharpshooter: the four Traitors and the Sharpshooter.
  { line: "305171:A:1", name: "Forced: at the end of the round a token goes on Massing at the Isen", layout: { stage: "305181", staging: ["305171", MASSING] }, act: announce("endOfRound"), expect: damageOn(MASSING, 2) },
  { line: "305171:A:2", name: "Shadow: the defending player places a token on Massing at the Isen", layout: { stage: "305181", staging: [MASSING], engaged: ["f3"] }, act: [attack("f3", { shadow: "305171", undefended: true }), answer("token")], expect: [damageOn(MASSING, 1), zone("f3", "engaged")] },
  { line: "305171:A:2", name: "Shadow: the defending player returns the attacking enemy to the staging area after the attack instead", layout: { stage: "305181", staging: [MASSING], engaged: ["f3"] }, act: [attack("f3", { shadow: "305171", undefended: true }), answer("staging")], expect: [damageOn(MASSING, 0), zone("f3", "staging")] },
  { line: "305172:A:2", name: "Forced: after an undefended attack by it the defending player raises their threat by 3", layout: { stage: "305181", staging: [MASSING], engaged: ["305172"] }, act: [attack("305172", { undefended: true }), answer("threat")], expect: threat(31) },
  { line: "305172:A:3", name: "Refresh Action: the engaged player spends 2 resources to discard it", layout: { stage: "305181", phase: "Refresh", heroResources: 2, engaged: ["305172"] }, act: resolve("305172", "action"), expect: zone("305172", "encounterDiscard") },
  { line: "305173:A:2", name: "Shadow: the defending player places a token on Massing at the Isen", layout: { stage: "305181", staging: [MASSING], engaged: ["f3"] }, act: [attack("f3", { shadow: "305173", undefended: true }), answer("token")], expect: [damageOn(MASSING, 1), damageOn("dh1", 1)] },
  { line: "305173:A:2", name: "Shadow: the attacking enemy gets +3 Attack instead (1 and 3 make 4 damage)", layout: { stage: "305181", staging: [MASSING], engaged: ["f3"] }, act: [attack("f3", { shadow: "305173", undefended: true }), answer("attack")], expect: [damageOn(MASSING, 0), damageOn("dh1", 4)] },
  { line: "305174:A:1", name: "While any player holds 3 or more cards it has archery 3", layout: { stage: "305181", staging: ["305174"], hand: ["event", "event", "event"] }, act: [], expect: stat("305174", "archery", 3) },
  { line: "305174:A:2", name: "While any player holds 5 or more cards it cannot be optionally engaged", layout: { stage: "305181", staging: ["305174"], hand: ["event", "event", "event", "event", "event"] }, act: [], expect: flag("305174", "cannotBeOptionallyEngaged") },
  { line: "305174:A:3", name: "its Shadow gives the attacking enemy +2 Attack", act: [attack("f0", { shadow: "305174" }), defend("dh1")], expect: damageOn("dh1", 1) },

  // 305175 Orator's Hall, 305176 Traitor's Redoubt, 305177 Plains of Strife.
  { line: "305175:A:1", name: "the players cannot travel to it, and player card effects cannot place progress on it", layout: { stage: "305181", phase: "Travel", staging: ["305175"] }, act: [], expect: [offers("Travel", undefined, false), flag("305175", "noPlayerProgress")] },
  { line: "305175:A:2", name: "Planning Action: exhausting a hero places progress equal to its printed Willpower (2) on it", layout: { stage: "305181", phase: "Planning", staging: ["305175"] }, act: resolve("305175", "action"), expect: [progressOn("305175", 2), exhausted("dh1")] },
  { line: "305176:A:2", name: "Travel: each player searches the encounter deck for a Traitor and puts it into play engaged with them", layout: { stage: "305181", phase: "Travel", staging: ["305176"], deck: ["f0", "305170"] }, act: travel("305176"), expect: zone("305170", "engaged") },
  { line: "305176:A:3", name: "Response: when it leaves play explored a token comes off Massing at the Isen", layout: { stage: "305181", active: "305176", staging: [{ code: MASSING, damage: 2 }] }, act: [quest("success"), respond("305176")], expect: damageOn(MASSING, 1) },
  { line: "305177:A:2", name: "While it is in the staging area Rohan enemies get +1 Threat, and others do not", layout: { stage: "305181", staging: ["305177", "305162", "305161"] }, act: [], expect: [stat("305162", "threat", 4), stat("305161", "threat", 5)] },
  { line: "305177:A:3", name: "While it is the active location Rohan enemies get +1 Attack", layout: { stage: "305181", active: "305177", engaged: ["305162"] }, act: [], expect: stat("305162", "attack", 6) },
  { line: "305177:A:4", name: "Shadow: a Rohan attacker makes an additional attack against you after this one", layout: { stage: "305181", engaged: ["305162"] }, act: [attack("305162", { shadow: "305177", undefended: true }), answer("token")], expect: zone("dh1", "discard") },

  // 305178 Cutthroat's Strike.
  { line: "305178:A:2", name: "Forced: attached to an enemy that attacks it gives that enemy +5 Attack for the attack (1 and 5 make 6 damage), then the card is discarded", layout: { stage: "305181", staging: [MASSING], engaged: ["f3"], attached: [{ code: "305178", encounter: true, to: "f3" }] }, act: attack("f3", { undefended: true }), expect: [damageOn("dh1", 6), zone("305178", "encounterDiscard")] },
  { line: "305178:A:3", name: "When Revealed: it attaches to the enemy in play with the lowest engagement cost", layout: { stage: "305181", deck: ["f0"], staging: ["f3"], engaged: ["305161"] }, act: reveal("305178"), expect: attachedTo("305178", "305161") },

  // 305179 Oaths of the Rohirrim, 305180 Seeking Support, 305181 Halls of Ealdwulf: the stage lines.
  { line: "305179:B:1", name: "When Revealed: the player either places a token on Massing at the Isen, or reveals an encounter card", layout: { stage: "305179", staging: [MASSING], deck: ["f0"] }, act: [resolve("305179", "whenRevealed"), answer("token")], expect: [damageOn(MASSING, 1), zone("f0", "encounterDeck")] },
  { line: "305179:B:1", name: "When Revealed: the player reveals an encounter card instead of the token", layout: { stage: "305179", staging: [MASSING], deck: ["f0"] }, act: [resolve("305179", "whenRevealed"), answer("reveal")], expect: [damageOn(MASSING, 0), zone("f0", "staging")] },
  { line: "305180:A:1", name: "When Revealed: the first player chooses a set-aside Mustering side quest and reveals it", layout: { stage: "305180", side: "A", setAside: ["305165", "305166"] }, act: [resolve("305180", "whenRevealed"), answer("305166")], expect: [zone("305166", "staging"), zone("305165", "setAside")] },
  { line: "305180:B:1", name: "Seeking Support cannot be chosen as the current quest during the quest phase", layout: { stage: "305180" }, act: [], expect: flag("305180", "cannotBeCurrentQuest") },
  { line: "305181:A:1", name: "When Revealed: a token for each player goes on Massing at the Isen, then every set-aside Assassin joins the staging area", layout: { stage: "305181", side: "A", seats: 2, staging: [MASSING], setAside: ["305161", "305162"] }, act: resolve("305181", "whenRevealed"), expect: [damageOn(MASSING, 2), zone("305161", "staging"), zone("305162", "staging")] },
  { line: "305181:B:1", name: "Assassin enemies are immune to player card effects", layout: { stage: "305181", staging: ["305161"] }, act: [], expect: flag("305161", "immuneToPlayerCards") },
];

cardSpecs("mustering-of-the-rohirrim", ROWS);
