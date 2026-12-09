// Rules: alep.cave, alep.caves-adjacent-connected, alep.caves-movement, alep.search-this-cave, alep.clues, rr.forced, rr.shadow-effects, rr.reveal, rr.cost, rr.surge, rr.immune, rr.cannot, rr.step-6-11 (data/rules/entries.json); ledger lines of The Glittering Caves (data/printed/oaths-of-the-rohirrim.json).
import { announce, answer, attachedTo, attack, cardSpecs, count, damageOn, exhausted, flag, handCount, offers, progressOn, quest, resolve, resourcesOn, reveal, side, stat, threat, travel, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for The Glittering Caves (oaths-of-the-rohirrim part 7): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests).
// The stand-in heroes dh1 and dh2 belong to the first seat, dh3 to the second; every seat starts at threat 28. The default map is the caves in code order (4 columns by 3 rows, 304130 top left to 304141 bottom right), every token on 304130 Fork and Helm on 304141 Cave Opening; a layout names the tokens (`caves.at`), Helm, progress and the clues.
// `f0` and `f3` are plain enemies of Threat 0 and 3. What a row cannot hold (a second use, a choice of the first player, a duration, the order of two effects, a false case) is a test titled with its line id in the files beside this one.
const ROWS: readonly Row[] = [
  // 304111 Helm's Horn.
  { line: "304111:A:2", name: "When Revealed: Helm Hammerhand flips over", layout: { stage: "304143", staging: ["304112"], setAside: ["304111"] }, act: resolve("304111", "whenRevealed", "304111"), expect: side("304112", "B") },

  // 304112 Helm Hammerhand.
  { line: "304112:A:1", name: "immune to player card effects, cannot be engaged, and keeps its shadow cards past the combat phase", layout: { stage: "304142", staging: ["304112"] }, act: [], expect: [flag("304112", "immuneToPlayerCards"), flag("304112", "cannotBeEngaged"), flag("304112", "keepShadowCards")] },
  { line: "304112:B:1", name: "side B: immune, cannot leave the staging area, considered engaged with each player, any player may attack it, and keeps its shadow cards", layout: { stage: "304143", staging: ["304112"], setAside: ["304111"] }, act: resolve("304111", "whenRevealed", "304111"), expect: [flag("304112", "immuneToPlayerCards"), flag("304112", "cannotLeaveStaging"), flag("304112", "engagedWithAll"), flag("304112", "attackableByAny"), flag("304112", "keepShadowCards")] },

  // 304114 Small Stream, 304115 Wonders of Aglarond, 304116 Alluring Paths, 304117 Guard the Entrance!
  { line: "304114:A:1", name: "Travel: each player discards a card at random from their hand to travel here", layout: { stage: "304142", phase: "Travel", staging: ["304114"], hand: ["event", "event"] }, act: travel("304114"), expect: handCount(1) },
  { line: "304115:A:1", name: "Forced: after it leaves play 4 progress go on a cave the first player picks that holds no token, and an encounter card is revealed", layout: { stage: "304142", deck: ["f0"], staging: ["304115"], caves: { at: ["304130"] } }, act: [announce("leftPlay", "304115"), answer("304135")], expect: [progressOn("304135", 4), zone("f0", "staging")] },
  { line: "304115:A:2", name: "Shadow: the defending player may raise their threat by 2 instead of moving Helm", layout: { stage: "304142", engaged: ["f3"], caves: { at: ["304130"] } }, act: [attack("f3", { shadow: "304115", undefended: true }), answer("threat")], expect: threat(30) },
  { line: "304116:A:1", name: "the players must travel to it when no location is active: they cannot decline", layout: { stage: "304142", phase: "Travel", staging: ["304116", "place"] }, act: [], expect: offers("DeclineTravel", undefined, false) },
  { line: "304117:A:1", name: "When Revealed: each player raises their threat by the number of caves connected to their own cave (Fork 2, Dead End 1)", layout: { stage: "304142", seats: 2, deck: ["f0"], caves: { at: ["304130", "304131"] } }, act: reveal("304117"), expect: [threat(30, 0), threat(29, 1)] },
  { line: "304117:A:2", name: "Shadow: the defending player discards a resource from each of their heroes' pools", layout: { stage: "304142", heroResources: 2, engaged: ["f3"] }, act: attack("f3", { shadow: "304117", undefended: true }), expect: [resourcesOn("dh1", 1), resourcesOn("dh2", 1)] },

  // 304118 to 304120 Forgotten Shade.
  ...["304118", "304119", "304120"].flatMap((code): Row[] => [
    { line: `${code}:A:1`, name: "while making engagement checks against a player that has not moved this round it gets -30 engagement cost", layout: { stage: "304142", staging: [code] }, act: [], expect: flag(code, "lessEngagementVsUnmoved") },
    { line: `${code}:A:2`, name: "while engaged with a player that has not moved this round it cannot take damage", layout: { stage: "304142", engaged: [code], caves: {} }, act: [], expect: flag(code, "cannotTakeDamage") },
  ]),

  // 304121 to 304123 Radiant Caverns.
  ...["304121", "304122", "304123"].flatMap((code): Row[] => [
    { line: `${code}:A:2`, name: "Forced: after it is explored it is dealt facedown to Helm Hammerhand as a shadow card", layout: { stage: "304142", staging: ["304112", code] }, act: announce("leftPlay", code, { explored: true }), expect: zone(code, "shadow") },
    { line: `${code}:A:3`, name: "Shadow: the attacking enemy gets +1 Attack for each shadow card dealt to it (1 here: 1 Attack and 1 more is 2 damage)", layout: { stage: "304142", engaged: ["f3"] }, act: attack("f3", { shadow: code, undefended: true }), expect: damageOn("dh1", 2) },
  ]),

  // 304124 to 304126 Killing with Fear, 304127 and 304128 Echoes in the Deep, 304129 Twisting Paths.
  ...["304124", "304125", "304126"].map((code): Row => ({ line: `${code}:A:1`, name: "When Revealed: a player 1 or fewer caves from Helm deals 1 damage to each exhausted character and each Dunland enemy engaged with them", layout: { stage: "304142", deck: ["f0"], exhaustedCards: ["dh1"], engaged: ["300033"], caves: { at: ["304140"], helm: "304141" } }, act: reveal(code), expect: [damageOn("dh1", 1), damageOn("dh2", 0), damageOn("300033", 1)] })),
  ...["304127", "304128"].map((code): Row => ({ line: `${code}:A:1`, name: "When Revealed: Helm moves 1 step toward the nearest player; with no player at his cave there is no attack and the card gains Surge", layout: { stage: "304142", deck: ["f0"], caves: { at: ["304130"], helm: "304141" } }, act: reveal(code), expect: zone("f0", "staging") })),
  { line: "304129:A:2", name: "When Revealed: the first player attaches it faceup to a cave; it has Surge", layout: { stage: "304142", deck: ["f0"], caves: { at: ["304130"] } }, act: [reveal("304129"), answer("304135")], expect: [attachedTo("304129", "304135"), zone("f0", "staging")] },
  { line: "304129:A:3", name: "Shadow: its When Revealed resolves: the first player attaches it to a cave", layout: { stage: "304142", engaged: ["f3"], caves: { at: ["304130"] } }, act: [attack("f3", { shadow: "304129", undefended: true }), answer("304135")], expect: attachedTo("304129", "304135") },

  // 304130 to 304141, the twelve caves: the Forced line after a move and the Travel Action that searches. Each Travel Action pays its cost, reveals the clue (a Forgotten Shade here, which joins the staging area) and puts the damage token on the cave the clue names.
  { line: "304130:A:1", name: "Forced: after you move to this cave cards are discarded from the encounter deck until an enemy is discarded, and you engage it", layout: { stage: "304142", deck: ["304117", "f3", "f0"], caves: { at: ["304130"] } }, act: announce("movedToCave", undefined, { subject: "304130" }), expect: [zone("304117", "encounterDiscard"), zone("f3", "engaged"), zone("f0", "encounterDeck")] },
  { line: "304131:A:1", name: "while you are at this cave your heroes cannot gain resources", layout: { stage: "304142", caves: { at: ["304131"] } }, act: [], expect: flag("dh1", "cannotGainResources") },
  { line: "304132:A:1", name: "Forced: after you move to this cave you discard characters you control until you control 6 or fewer", layout: { stage: "304142", play: ["ally", "ally", "ally", "ally", "ally"], caves: { at: ["304132"] } }, act: [announce("movedToCave", undefined, { subject: "304132" }), answer("ally")], expect: count("ally", "discard", 1) },
  { line: "304134:A:1", name: "characters at this cave cannot be readied by player card effects", layout: { stage: "304142", caves: { at: ["304134"] } }, act: [], expect: flag("dh1", "cannotReadyByPlayerCard") },
  { line: "304135:A:1", name: "Forced: after you move to this cave raise your threat by 3", layout: { stage: "304142", caves: { at: ["304135"] } }, act: announce("movedToCave", undefined, { subject: "304135" }), expect: threat(31) },
  { line: "304136:A:1", name: "characters at this cave get -1 Attack and -1 Defense and are removed from the game when they leave play", layout: { stage: "304142", caves: { at: ["304136"] } }, act: [], expect: [stat("dh1", "attack", 1), stat("dh1", "defense", 1), flag("dh1", "removedWhenLeavesPlay")] },
  { line: "304137:A:1", name: "Forced: after you move to this cave exhaust 2 characters you control", layout: { stage: "304142", caves: { at: ["304137"] } }, act: announce("movedToCave", undefined, { subject: "304137" }), expect: [exhausted("dh1"), exhausted("dh2")] },
  { line: "304138:A:1", name: "Forced: after you move to this cave choose a treachery in the discard pile and reveal it", layout: { stage: "304142", discard: ["304117"], caves: { at: ["304138"] } }, act: announce("movedToCave", undefined, { subject: "304138" }), expect: threat(30) },
  { line: "304140:A:1", name: "Forced: after you move to this cave discard attachments you control until no character you control has more than 2", layout: { stage: "304142", attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }], caves: { at: ["304140"] } }, act: announce("movedToCave", undefined, { subject: "304140" }), expect: count("attachment", "discard", 1) },

  // 304142 Search the Caves and 304143 Find Helm's Horn.
  { line: "304142:B:1", name: "the progress of a successful quest goes on the cave with a player token and the stage keeps none", layout: { stage: "304142", caves: { at: ["304135"] } }, act: quest("success"), expect: [progressOn("304135", 4), progressOn("304142", 0)] },
  { line: "304143:A:1", name: "When Revealed: Helm's Horn is attached facedown as a clue to the one undamaged cave", layout: { stage: "304143", side: "A", setAside: ["304111"], caves: { at: ["304130"], damage: ["304130", "304131", "304132", "304133", "304134", "304135", "304136", "304137", "304138", "304139", "304140"] } }, act: resolve("304143", "whenRevealed"), expect: zone("304111", "under") },
  { line: "304143:B:1", name: "the progress of a successful quest goes on any cave the first player picks, and the stage keeps none", layout: { stage: "304143", caves: { at: ["304135"] } }, act: [quest("success"), answer("304141"), answer("304141"), answer("304141"), answer("304141")], expect: [progressOn("304141", 4), progressOn("304143", 0)] },
];

cardSpecs("the-glittering-caves", ROWS);
