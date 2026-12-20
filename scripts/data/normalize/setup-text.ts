import type { Card } from "../../../src/catalog/card-facts.ts";
import { readAngmarAwakened } from "./setup-angmar-awakened.ts";
import { readEredMithrin } from "./setup-ered-mithrin.ts";
import { readReturnOfTheKing } from "./setup-return-of-the-king.ts";
import { readCycles } from "./setup-cycles.ts";
import { readTwoTowers } from "./setup-two-towers.ts";
import { isNameList, namedBy, setsOf, stepWith } from "./setup-names.ts";

// What a Setup line says, as data. A sentence the patterns do not read is returned in `unread`, so a new Setup
// verb fails a build loudly instead of being skipped. Names are found by matching the known card names of the
// scenario (longest first), because a name can hold commas ("Doom, Doom, Doom") or a period ("Mr. Underhill").
export type SetupClause =
  // `eachPlayer`: "Each player sets 1 copy of X aside" (the copies each player sets aside); absent, the Setup sets the cards aside once.
  | { kind: "aside"; codes: string[]; allCopies: boolean; eachPlayer?: number }
  // `many`: "(2 instead if there are 3 or more players in the game)" -- that many copies from that many players on.
  | { kind: "stage"; codes: string[]; perPlayer: number | null; count: number; many?: { count: number; from: number } }
  | { kind: "active"; codes: string[] }
  | { kind: "attachRingBearer"; codes: string[] }
  // `ifTreasures`: Ered Mithrin's "If there are 6 or more treasures recorded in the campaign log, shuffle Dragon-sickness into the encounter deck".
  | { kind: "shuffleInto"; codes: string[]; into: "encounter deck" | "burden deck" | "Corsair deck" | "Caves deck"; set: string | null; ifTreasures?: number }
  | { kind: "lifeSet"; amount: number }
  | { kind: "damageOn"; codes: string[]; amount: number }
  | { kind: "eachPlayerAddsLocation"; count: number }
  | { kind: "shuffleEncounterDeck" }
  | { kind: "choose"; codes: string[]; who: string; attach: boolean }
  | { kind: "earned"; codes: string[] }
  | { kind: "waivePenalty" }
  | { kind: "leftoverIntoFirstPlayerDeck" }
  // Mirkwood Paths and The Dark of Mirkwood (docs/scenarios/mirkwood-paths.md, Mirkwood Paths and The Dark of Mirkwood). Each is quoted from a ledger line.
  // "Search the encounter deck for X and Y": finds the cards; the next clause says where they go.
  | { kind: "search"; codes: string[] }
  // "Search the encounter deck for the 3 objective cards, reveal and place them in the staging area."
  | { kind: "searchObjectives"; count: number }
  // "Each player reveals 1 card from the top of the encounter deck, and adds it to the staging area."
  | { kind: "eachPlayerReveals"; count: number }
  // "Attach 1 encounter card to each objective card."
  | { kind: "attachEncounterToObjectives"; count: number }
  // "Put Mendor into play."
  | { kind: "putIntoPlay"; codes: string[]; under?: "dreamChaser" | "anyPlayer" | "engagedFirstPlayer" | "guardian" | "firstPlayer" }
  // "Attach X to a hero of the first player's choice." / "The first player attaches X to one of his heroes."
  // `anyPlayer`: "Attach Wormsbane to a hero, Broken side face-up" names no player.
  | { kind: "attachChosen"; codes: string[]; who: "firstPlayer" | "anyPlayer" }
  // "Each player chooses 1 Adaptation boon attachment and attaches it to one of their heroes."
  | { kind: "eachPlayerChoosesBoon"; trait: string }
  // "Add each copy of X in a player's hand to the Campaign Pool." / "... and add it to the Campaign Pool."
  | { kind: "addToCampaignPool"; codes: string[] }
  // "Each player adds 1 copy of X to their hand after drawing their starting hand (including taking a mulligan)."
  | { kind: "addToHandAfterMulligan"; codes: string[]; count: number }
  | { kind: "step"; step: SetupStep; codes: string[]; to?: string[]; count?: number; copies?: number; resources?: number; many?: { count: number; from: number }; sets?: string[]; asideSets?: string[]; players?: boolean; trait?: string }
  // Ered Mithrin (docs/scenarios/ered-mithrin.md, Ered Mithrin), each quoted from data/printed/ered-mithrin.json.
  // "Shuffle the encounter deck and discard cards from the top until X locations are discarded, where X is the number of players. Add each
  // discarded location to the staging area." (`amount` "playersLessOne": "X is 1 less than the number of players in the game";
  // `eachPlayer`: "Each player discards cards from the top of the encounter deck until he discards an enemy or location and adds that card to the staging area".)
  | { kind: "discardToStaging"; types: ("enemy" | "location")[]; amount: "players" | "playersLessOne" | { count: number; manyCount: number; from: number }; eachPlayer: boolean; shuffleFirst: boolean }
  // "If \"Turayn has taken an oath of vigilance,\" search the encounter deck for 3 treacheries and remove them from the game" (`ifLogged` null: no condition):
  // `from` is the deck, `nonUnique` the "non-unique" qualifier, `except` "not named Grey Mountain Giant", `alsoCaves` "and the Caves deck for 1 location".
  | { kind: "removeCards"; ifLogged: string | null; count: number; what: "treachery" | "location" | "enemy"; nonUnique: boolean; except: string | null; alsoCaves: number | null }
  // "A player may search their deck for a unique boon ally and add it to their hand" / "Each player may search their deck for a boon or treasure card ...".
  | { kind: "searchDeckForBoon"; who: "aPlayer" | "eachPlayer"; unique: boolean; cards: "boon ally" | "boon or treasure" | "boon" };

// Dream-chaser (docs/scenarios/dream-chaser.md, Dream-chaser): the Setup steps of its stage 1A and campaign cards. Every one is quoted from a
// ledger line (data/printed/dream-chaser.json) and names the cards (and, for the deck steps, the encounter sets) it moves; the build checks
// that each card the load list puts in a pile is placed by one of them, the engine families of phases 39 to 48 run them.
export type SetupStep =
  | "prepareCorsairDeck" // dcce.corsair-deck
  | "prepareUnchartedDeck" // dcce.uncharted-deck
  | "prepareGrottoDeck" // dcce.grotto-deck
  | "prepareIslandMap" // dcce.island-map
  | "prepareStormcallerArea" // dcce.stormcallers-area
  | "prepareFleet" // dcce.prepare-your-fleet
  | "shuffleStageTwos" // the quest deck's stage 2 cards in random order (Dream-chaser; Flight from Moria's "Prepare the quest deck", dwd.creating-the-quest-deck)
  | "damageTrade" // "its controller may deal N damage to it to ..."
  | "threatTrade" // "raise their threat by N to attach X to a hero"
  | "addFromDeck" // locations from the top of the Uncharted or Grotto deck to the staging area
  | "takeControl" // "The first player takes control of X"
  | "attach" // "Attach X to Y"
  | "flipToCampaignSide" // "Flip the Stormcaller to its 'Campaign Mode only' side"
  | "discardAflame" // Raid on the Grey Havens: discard from the encounter deck until X Aflame locations are discarded
  | "reshuffleDiscard"
  | "chooseCopies" // "Each player may choose one copy of X and add it to their hand"
  | "plusOneX" // "For this game, X is plus 1 for each of those copies"
  | "buildDeck" // the encounter sets the encounter deck is built from
  | "secondDeck" // an encounter set set aside as an inactive second encounter deck
  | "islandMapStart" // the starting active location of the Island Map
  | "secrets" // cards placed facedown under locations
  | "searchChoice" // "Search the encounter deck for a Dol Amroth objective of your choice"
  | "putIntoPlayIfLogged" // 'If "Gavin returned," put him into play under any player's control': codes are the card the log fact is about
  | "flipCampaignCard" // "Flip this card over": the campaign card turns to its standing back
  | "resolveGuarded"
  // Ered Mithrin (emce.*): each quoted from a stage 1A or campaign card Setup.
  | "buildEvilCreaturesDeck" // "Create the Evil Creatures deck (see insert) and place it next to the quest deck": emce.evil-creatures-deck
  | "buildCavesDeck" // "Build the Caves deck (see insert) and set it next to the quest deck": emce.caves-deck
  | "prepareQuestDeck" // "Create the Caves deck and the quest deck (see insert)": emce.gundabad-quest-deck
  | "buildSideQuestDeck" // "Search the encounter deck for all 8 encounter side quests, shuffle them together, and place them facedown next to the quest deck": emce.side-quests
  | "setSetsAside" // "Set the Spiders of Mirkwood and Dol Guldur Orcs encounter sets aside, out of play": asideSets
  | "asideEachOtherObjective" // "Set each other objective and objective-ally aside, out of play"
  | "shuffleAsideIntoCaves" // "Shuffle 2 set aside Dragon Sign objectives into the Caves deck"
  | "searchAndStage" // "The first player may search the encounter deck for a copy of Twilight Hall and add it to the staging area"
  | "attachTreasure" // "the players look at 3 random undiscovered treasures and attach 1 of them to Twilight Hall as a guarded objective": emce.treasure
  | "claimTreasure" // "When free of encounters, the players claim the treasure and attach it to any character"
  | "haldanMayBeHero" // "and Haldan may be included among a player's heroes": emce.haldan
  | "trustInUrdug" // "The first player may put their trust in Urdug by placing a resource on him (from the token pool)": campaign card 12184
  | "cunningUnlessTrusted" // "If they don't, shuffle a copy of the Urdug's Cunning burden into the encounter deck"
  | "eachOtherPlayerReveals" // "Each other player reveals an encounter card"
  | "ignoreKeywords" // "Ignore the deep keyword" / "Ignore the deep and discover keywords": sets are the keywords
  // The Two Towers (mec112.*): each quoted from a stage 1A or campaign card Setup.
  | "removeFromPool" // "Remove Gildor Inglorion and Mr. Underhill from the Campaign Pool": `to` are the pool cards
  | "removeBurdens" // "Remove each burden with the following burden set icons from the encounter deck [and each player's deck]: <sets>": `sets` are the burden sets, `players` the decks
  | "chooseCaptives" // "Each player chooses 1 non-Fellowship hero he controls to be a Captive and places it faceup underneath To Isengard! (If playing campaign mode, choose each captive from the Campaign Log instead)": `to` the objective
  | "setPursuit" // "Set the pursuit value to 10": mec112.pursuit
  | "shuffleIntoDecks" // "Each player shuffles 1 copy of The Searching Eye into his deck"
  | "chooseResourceOrCopy" // "Each player must choose: either add 1 resource to each of his heroes' pools, or shuffle 1 copy of Brace of Coneys into his deck": `resources` the resources for each hero, `count` the copies
  | "chooseCounselsOrAdvance" // "the players must choose: either each player shuffles 1 copy of Poisoned Counsels into his deck, or advance to stage 2A (bypassing stage 1B)": `count` the stage, `copies` the copies each player shuffles in
  | "eachOtherPlayerAddsLocation" // "Each player, except the first player, searches the encounter deck for a different non-unique location and adds it to the staging area"
  | "shuffleSetUnder" // "Shuffle the Men of Harad encounter set and place it facedown under The Cross-roads": `asideSets` the set, `to` the card
  // The Return of the King (mec113.*): each quoted from a stage 1A or campaign card Setup.
  | "attachToThreatDial" // "Each player attaches a copy of Overcome by Fear to his threat dial"
  | "removeFromGame" // "Remove each unattached copy of Overcome by Fear from the game"
  | "raiseThreatForSearch" // "The first player may raise each player's threat by 1 to search his deck for Andúril and add it to his hand": `count` the threat, `codes` the card
  | "eachPlayerAddsTraitLocation" // "Each player searches the encounter deck for a Ship location and adds it to the staging area": `trait` the location's trait
  | "attachToDifferentHeroes" // "The players may attach Esquire of Rohan and Esquire of Gondor to different heroes"
  | "asideLogged" // "Set each Harad enemy recorded in the campaign log aside, out of play": the enemies the campaign log records, not named by the card
  | "placeLoggedResources" // "place X resources on it, where X is the number recorded in the campaign log" (and the Mount Doom card's "X is the number of resource tokens on The Black Gate"): `codes` the card
  | "loseRingBearer" // "The first player loses control of the Ring-bearer and place it faceup under Topmost Chamber as a guarded objective": `to` the objective
  | "attachToRingBearerHero" // "Then, the first player attaches Last of the Company to a hero he controls and attaches The One Ring to that hero"
  | "attachToCarrier" // "Attach A Heavy Burden to the hero with Last of the Company attached": `to` the attachment that marks the hero
  // Angmar Awakened (mec108.*): each quoted from a stage 1A or campaign card Setup.
  | "placeDamageForResources" // "each player may place 4 damage on Protect the Innocent to add 1 resource to each of their heroes' resource pools": `count` the damage, `resources` the resources
  | "placeLoggedDamage" // "place damage on it equal to the amount of damage noted in the Campaign Log": `codes` the card (Protect the Innocent)
  | "buildOrcDeck" // "Create the Orc deck (see insert) and set it next to the quest deck": mec108.orc-deck
  // The Battle of Lake-town: each quoted from the stage 1A card Setup.
  | "buildSmaugDeck" // "Shuffle all copies of Smaug into a separate Smaug Deck": `codes` the three Smaug titles
  // The Ruins of Belegost: each quoted from the stage 1A card Setup (50601).
  | "hideLoot" // "Randomly select 1 of the 5 remaining Loot objectives and place it facedown underneath Stalking the Ruins": `codes` the five, `to` Stalking the Ruins
  | "shuffleOthersIn" // "Shuffle the others into the encounter deck": `codes` the five Loot objectives
  // Murder at the Prancing Pony: each quoted from the stage 1A card Setup (50701).
  | "findSuspectsAndHideouts" // "Search the encounter deck for the 5 Suspect enemies and 5 Hideout locations": `codes` the ten
  | "hideSuspectAndHideout" // "Randomly select 1 Suspect and 1 Hideout and set them aside out of play, facedown (without looking at them)": `codes` the ten
  | "buildInvestigationDeck" // "Build the Investigation deck (see rules)": `codes` the ten and Taken by Surprise; the eight not hidden and Taken by Surprise are shuffled facedown into the deck
  // The Siege of Annúminas: quoted from the stage 1A card Setup (50803).
  | "arrangeQuestDecks" // "Arrange the quest cards into three separate quest decks: 1A-3A, 1C-3C, and 1E-3E" (Standard Game Mode, 50801)
  | "removeQuestDecks" // "Remove the 1C-3C deck and 1E-3E deck from the game": the six quest cards of the other two decks
  | "setCityStrength" // "set its city strength to 20": `codes` Annúminas, `count` the strength
  | "flipModeCard" // "Flip this card over and place it next to the quest deck": the mode card's back (its Forced lines) is in play all game
  | "raiseCityStrengthPerPlayer" // "Then, increase its value by 5 for each player" (Attack on Dol Guldur's Standard Game Mode, 50931): `codes` Dol Guldur, `count` the strength each player adds
  | "eachHeroResources" // "Each player adds 1 resource to each of his heroes' resource pools": `resources` the resources for each hero (The Mines of Moria, 51201)
  | "searchZeroCostPerPlayer" // "The opposing team searches the encounter deck for one different 0 cost enemy or 0 cost location per player and adds them to the staging area" (The Wizard's Quest, 51001)
  | "gateAmongLocations" // "One of those locations must be Gate of Annúminas": `codes` Gate of Annúminas, one of the locations the players search for
  | "revealPerPlayer" // "Reveal 1 card from the encounter deck per player"
  | "addToStartingHand" // "Each player adds 1 copy of Determination to their starting hand"
  | "shuffleHandIntoDeck" // "Each player shuffles his starting hand into his deck"
  | "prepareCapturedDeck" // "Each player prepares a separate captured deck (see insert)": mec108.captured-deck
  | "startingHero" // "Each player adds 2 resources to his starting hero and sets his threat to that hero's threat cost"
  | "drawNewHand" // "Each player draws a new starting hand of 3 cards"
  | "setAsideCapturedBoons" // "Set aside any permanent boon attachments on heroes that are added to a player's captured deck"
  | "captureUnder" // "capturing the bottom 5 cards of each player's captured deck underneath it": `codes` the card, `count` the cards
  | "revealSafeLocationGuarded" // "Reveal 1 of those side quests at random and 1 of those safe locations at random, adding them to the staging area with the safe location guarded by the side quest"
  | "shuffleRemainingSafe" // "Shuffle the remaining side quests and safe locations back into the encounter deck"
  | "mayBeHero" // "Amarthiúl may be included among a player's heroes": `to` the cards of that name
  | "reanimateTopCard" // "Each player reanimates the top card of his deck": mec108.reanimated-dead
  | "heroesBeginDamaged" // "Each hero begins the game with damage on them equal to the amount noted for them in the Campaign Log"
  | "chooseItemBoons" // "Each player chooses an Item boon (excluding Andúril) from the campaign pool and sets it aside, out of play": `codes` the excluded boon
  // The cycles (scripts/data/normalize/setup-cycles.ts).
  | "createRiddleArea" // The Hobbit, Dungeons Deep and Caverns Dim: "Create a riddle area with stage 2A and follow the setup instructions on that card": hob.riddle-area
  // Against the Shadow (scripts/data/normalize/setup-against-the-shadow.ts).
  | "buildUnderworldDeck" // The Steward's Fear, "Create the underworld deck": `codes` the Streets of Gondor and Brigands enemies and the three Clue objectives (ats.setup-the-stewards-fear-underworld-deck)
  | "hideOneAside" // The Steward's Fear, "Shuffle all Villain cards and randomly set one aside, out of play, without looking at it. Remove the others from the game" (and the Plot cards): `codes` the cards it chooses from, `count` the ones removed
  | "eachPlayerChoosesEnemyAndLocation" // Assault on Osgiliath, "Each player chooses 1 enemy and 1 unique location and add them to the staging area"
  // The Ring-maker (scripts/data/normalize/setup-the-ring-maker.ts).
  | "eachPlayerAddsTraitEnemy" // The Fords of Isen, "Each player searches the encounter deck for 1 different Dunland enemy and adds it to the staging area": `trait` the enemies' trait
  | "eachPlayerEngagesTraitEnemy" // The Dunland Trap, "Each player searches the encounter deck for a Boar Clan enemy and puts it into play engaged with him": `trait` the enemies' trait
  | "createOutOfPlayDecks" // To Catch an Orc, "Each player removes the top 20 cards of his deck and places them aside, as an out-of-play deck": `count` the cards (rm.out-of-play-deck)
  | "shuffleIntoOutOfPlayDecks" // To Catch an Orc, "The first player takes Mugash plus 1 Mugash's Guard for each other player ... and randomly shuffles one facedown into each player's out-of-play deck": `codes` Mugash and his Guard (rm.mugash-player-card-backs)
  | "revealPlayersLessOne" // Into Fangorn, "Reveal X encounter cards where X equals the number of players in the game minus 1"
  | "buildRavenDeck" // The Antlered Crown, "Create the Raven deck (see insert) and set it next to the quest deck": `codes` the enemies of Dunland Warriors and Dunland Raiders (rm.raven-deck)
  | "eachPlayerChoosesRavenEnemy" // The Antlered Crown, "Each player chooses 1 different enemy from the Raven deck and adds it to the staging area"
  | "shuffleRavenDeck" // The Antlered Crown, "Shuffle the encounter deck and Raven deck"
  // Oaths of the Rohirrim (scripts/data/normalize/setup-oaths-of-the-rohirrim.ts).
  | "eachPlayerAddsEnemy" // Ambush at Erelas, "Each player searches the encounter deck for a different enemy and adds it to the staging area"
  | "searchEnemyToStaging" // The Aldburg Plot, "Search the encounter deck for an enemy and add it to the staging area (2 different enemies instead if there are 3 or more players)": `many` the enemies from that many players
  | "placeSteeds" // Fire on the Eastemnet, "Place 1 plus 3 Per Player steeds on Wild Steeds": `count` the steeds, `copies` the steeds for each player, `codes` the objective
  | "setUpCavesMap" // The Glittering Caves, "Set up the Caves Map and Clues (see insert)": `codes` the cave cards (the Caves Map), `asideSets` the set that forms the Clue deck
  | "buildMassingDeck" // Mustering of the Rohirrim, "Shuffle the 5 cards with the Massing trait together into a Massing deck": `codes` the five cards, `trait` Massing
  | "eachOtherPlayerAddsEnemy" // Blood in the Isen, "Each other player searches the encounter deck for a different enemy and adds it to the staging area"
  | "buildSharkeyDeck" // ALeP standalone scenarios (fan-made/setup-alep-standalone-scenarios.ts), The Scouring of the Shire, "Create the Sharkey deck (see insert)": `codes` the five Sharkey treacheries, the second encounter deck (alep.sharkey-deck)
  | "assembleMap" // The Nine are Abroad, "Assemble the Middle-earth Map": `codes` the ten Region cards, `asideSets` the set Regions (alep.middle-earth-map)
  | "placeStartProgress" // The Nine are Abroad, "Place 1 progress token on the region that shares a Trait with the greatest number of heroes": `count` the tokens
  | "setCurrentRegion" // The Nine are Abroad, "This is your current region"
  | "flipTrackerEpic" // The Nine are Abroad, "If there are 2 or more groups, flip it to the Epic side, and familiarize yourself with the treachery called The Nine Are Abroad"
  | "eachPlayerRevealsLocation" // The Nine are Abroad, "Each player searches the encounter deck for a non-unique location and reveals it"
  | "createStages" // The Siege of Erebor, "Create 4 \"stages\" from right (east) to left (west), and create a staging area in each": `count` the stages
  | "assignMainQuests" // The Siege of Erebor, "Assign the main quest cards 2A, 3A, 4A, and 5A to the stages from east to west": `codes` the four main quest cards
  | "resolveMainQuests" // The Siege of Erebor, "Resolve the \"when revealed\" effects on quest cards 2A, 3A, 4A, and 5A": `codes` the cards those effects place
  | "turnQuestOver" // The Siege of Erebor, "Then, turn this card over"
  | "createBoonsArea" // The Hobbit, "Create the boons area (see rules)" (alep.the-hobbit-boons-area)
  | "createStagePiles" // The Hobbit, "Create 5 piles of faceup encounter cards: Stage 2 ... Stage 6 by separating the encounter cards by their Stage X trait": `codes` the cards of those stages, `count` the piles
  | "remindContract" // The Hobbit, "Remind the players that Thorin's Company is a valid contract to select for this scenario"
  | "chooseModuleObjectives" // The Mirror of Galadriel, "From The Mirror of Galadriel encounter set, choose a Scenario and a Villain objective. Then choose a Wave 1 and a Wave 2 objective ...": `codes` the module objectives of the set (alep.the-mirror-of-galadriel-modules)
  | "removeUnchosenObjectives" // The Mirror of Galadriel, "Remove any unchosen objectives from the game"
  | "resolveChosenObjectives" // The Mirror of Galadriel, "Resolve the Setup effects on the 4 chosen objectives": `count` the objectives
  | "holdQuestFaceup" // The Mirror of Galadriel, "Do not flip this card over until the end of Setup"
  | "readPlayerCard" // The Hobbit, "Read the Master Burglar player card": `codes` the card
  // The Haradrim cycle (scripts/data/normalize/setup-haradrim.ts).
  | "putCopyEngagedEachPlayer" // Escape from Umbar, "Each player adds 1 different location ... and puts 1 copy of Umbar Sentry into play engaged with him": `codes` the enemy, `count` the copies
  | "setTemperature" // Desert Crossing, "Place the heat tracker next to the quest deck and set the temperature to 10": `count` the temperature (hrd.heat-tracker)
  | "moveHeroesToStaging" // The Long Arm of Mordor, "Move each hero to the staging area"
  | "takeObjectiveHero" // The Long Arm of Mordor, "Each player takes control of an objective-hero and adds 2 resources to its resource pool": `codes` the four objective-heroes, `resources` the resources (hrd.objective-heroes)
  | "heroesInStagingAreaBlank" // The Long Arm of Mordor, the lasting effect on heroes in the staging area (hrd.heroes-in-the-staging-area)
  | "createOrcsArea" // Race Across Harad, "Create the Orc's area with a second quest deck consisting of stage 1C, 2C, 3C, and 4C as well as Uruk Chieftain": `codes` the four stages and the Chieftain (hrd.prepare-the-orcs-area)
  | "revealRandomAsideObjective" // The Black Serpent, "The first player randomly selects 1 set aside Harad objective, reveals it, and adds it to the staging area": `codes` the three Harad objectives (hrd.guarded-x)
  | "captureAllyFromDeck" // The Dungeons of Cirith Gurat, "each player discards cards from the top of his deck until an ally that is not in play is discarded and attaches that ally to an unattached enemy in the staging area" (hrd.captives-of-cirith-gurat)
  // The Vengeance of Mordor cycle (scripts/data/normalize/setup-vengeance-of-mordor.ts).
  | "buildPowerOfMordorDeck" // The Temple of Doom, The Fortress of Nurn, "Create The Power of Mordor deck (see insert) and set it next to the quest deck": `asideSets` the set (vom.power-of-mordor-deck-the-temple-of-doom)
  | "shuffleStageTwosUnder" // The Temple of Doom, "Shuffle each of the stage 2 quest cards together and place them facedown under this stage"
  | "mustBeLocation" // Danger in Dorwinion, "One of those locations must be Side Street": `codes` the location
  | "buildCircuit" // Challenge of the Wainriders, "Build the circuit (see insert)" (vom.the-circuit)
  | "placeCircuitObjectives" // Challenge of the Wainriders, "Place The Wainriders and The Challengers objective cards at this stage": `codes` the two objectives
  | "trimDecks" // Under the Ash Mountains, "Each player with more than 40 cards in his deck discards cards from the top of his deck until he has 40 cards left": `count` the cards
  | "revealSideQuestFromDeck" // Under the Ash Mountains, "Shuffle the encounter deck and discard cards from the top until a side quest is discarded. Reveal that side quest."
  | "reshuffleDiscardIntoDeck" // Under the Ash Mountains, "Shuffle the encounter discard pile into the encounter deck"
  | "attachRandomCaptives" // The Land of Sorrow, "Attach a random Captive objective-ally to each Camp location as a guarded objective": `codes` the Captive objective-allies
  | "placeWardensUnderCamps" // The Land of Sorrow, "Place one random Warden enemy faceup (but not in play) under each Camp location": `codes` the Warden enemies
  | "limitDeckSize" // The Fortress of Nurn, "Player decks cannot exceed 50 cards": `count` the cards
  | "placePowerCardUnderSideQuests" // The Fortress of Nurn, "Place the top card of The Power of Mordor deck faceup under each side quest in play"
  | "placeDeckCardsUnder" // The Fortress of Nurn, "Each player places 8 cards from top of his deck under the quest deck and each side quest in play": `count` the cards
  | "shuffleAsideBack"; // "Then shuffle 1 'Sacked!' card per player back into the encounter deck" (Shadows of Mirkwood), "... 1 copy of A Foe Beyond per player ..." (Dwarrowdelf): `count` cards, `players` for each player

export type ParsedSetup = { clauses: SetupClause[]; unread: string[] };

// The clauses of one kind, and the cards the clauses of the given kinds name.
export function clausesOf<K extends SetupClause["kind"]>(parsed: ParsedSetup, kind: K): Extract<SetupClause, { kind: K }>[] {
  return parsed.clauses.filter((clause): clause is Extract<SetupClause, { kind: K }> => clause.kind === kind);
}
export function codesOf(parsed: ParsedSetup, kinds: readonly SetupClause["kind"][]): Set<string> {
  return new Set(parsed.clauses.flatMap((clause) => (kinds.includes(clause.kind) && "codes" in clause ? clause.codes : [])));
}

// `without` is the sentence with every card name blanked out: what is left says whether the sentence is only a list of names.
// `allCodesOf` returns every card that bears a name found in the sentence ("all copies of Galdor's Counsel": four cards of one name).
export type NameIndex = { cards: readonly Card[]; codesOf(sentence: string): string[]; allCodesOf(sentence: string): string[]; without(sentence: string): string; aliases: ReadonlyMap<string, string> };

// A name as the matcher compares it: lowercase, accents and curly apostrophes folded ("Círdan's Blessing" is "Cirdan's Blessing" in a
// source that drops the accent). Folding keeps every character's position, so a hit's offsets index the original sentence.
const fold = (text: string): string => text.normalize("NFD").replace(/\p{M}/gu, "").replaceAll("’", "'").toLowerCase();

// Builds the name matcher from the cards a scenario can name. When two cards share a name (the burden Pursued by the
// Enemy and the quest of the same name), the one in `prefer` wins.
export function nameIndex(cards: readonly Card[], prefer: ReadonlySet<string>): NameIndex {
  const byName = new Map<string, Card>();
  const everyone = new Map<string, string[]>();
  for (const card of cards) {
    const key = fold(card.name);
    const have = byName.get(key);
    if (!have || (prefer.has(card.code) && !prefer.has(have.code))) byName.set(key, card);
    everyone.set(key, [...(everyone.get(key) ?? []), card.code]);
  }
  // A boon and a burden can bear one name (Black Key): the sentence says "Black Key (boon)", which names the boon.
  for (const card of cards) {
    if (card.campaignKind == null) continue;
    const key = `${fold(card.name)} (${card.campaignKind})`;
    if (!byName.has(key)) byName.set(key, card);
    everyone.set(key, [...(everyone.get(key) ?? []), card.code]);
  }
  const names = [...byName.keys()].sort((a, b) => b.length - a.length);
  return {
    cards,
    aliases: new Map([...byName].map(([name, card]) => [name, card.code])),
    codesOf(sentence) {
      return scan(sentence).map((hit) => hit.code);
    },
    // Every card bearing the matched name itself: "Black Key (boon)" is the boon alone, "Black Key" both cards.
    allCodesOf(sentence) {
      return scan(sentence).flatMap((hit) => everyone.get(hit.name) ?? [hit.code]);
    },
    without(sentence) {
      let rest = fold(sentence);
      for (const hit of [...scan(sentence)].sort((a, b) => b.at - a.at)) rest = `${rest.slice(0, hit.at)} ${rest.slice(hit.at + hit.length)}`;
      return rest;
    },
  };
  function scan(sentence: string): { at: number; code: string; length: number; name: string }[] {
    {
      const lower = fold(sentence);
      const found: { at: number; code: string; length: number; name: string }[] = [];
      const taken: [number, number][] = [];
      for (const name of names) {
        let from = 0;
        for (;;) {
          const at = lower.indexOf(name, from);
          if (at < 0) break;
          const end = at + name.length;
          const word = (i: number) => /[\p{L}\p{N}]/u.test(lower[i] ?? " ");
          const clean = !word(at - 1) && !word(end);
          if (clean && !taken.some(([a, b]) => at < b && end > a)) {
            taken.push([at, end]);
            found.push({ at, code: byName.get(name)?.code ?? "", length: name.length, name });
          }
          from = at + 1;
        }
      }
      return found.sort((a, b) => a.at - b.at);
    }
  }
}

function sentencesOf(text: string): string[] {
  return text
    .replaceAll("Mr. ", "Mr_ ")
    .split(/(?<=\.)\s+(?=[A-Z])/)
    .map((sentence) => sentence.replaceAll("Mr_ ", "Mr. ").trim())
    .filter((sentence) => sentence !== "");
}

const WORD: Readonly<Record<string, number>> = { a: 1, an: 1, one: 1, two: 2, three: 3 };
const amount = (word: string | undefined): number => (word === undefined ? 1 : (WORD[word.toLowerCase()] ?? Number(word)));

// "(2 instead if there are 3 or more players in the game)", "(3 copies instead if there are 3 or 4 players in the game)",
// "(the top 3 instead if there are 3 or more players in the game)": the larger count from that many players on.
const MANY = /\s*\((?:the top )?(\d+)(?: copies)? instead if there are (\d+) or (?:more|\d+) players in the game\)/i;

// The Dream-chaser Setup steps (SetupStep). A sentence none of them reads returns null, and the other patterns try it. A step that
// names cards (take control, attach, a threat trade, the choices, the secrets) returns null when a name finds no card, so the sentence
// ends up unread and the scenario is not built; a name is never dropped silently.
function readDreamChaser(sentence: string, names: NameIndex): SetupClause[] | null {
  const step = stepWith(names.codesOf(sentence));
  const named = namedBy(names);
  let match: RegExpExecArray | null;
  if ((match = /^Prepare the (Corsair|Uncharted|Grotto) deck$/i.exec(sentence))) {
    const kind = { corsair: "prepareCorsairDeck", uncharted: "prepareUnchartedDeck", grotto: "prepareGrottoDeck" } as const;
    return [step(kind[(match[1] ?? "").toLowerCase() as "corsair" | "uncharted" | "grotto"], { codes: [] })];
  }
  if (/^Prepare the Island Map(?: \(see insert\))?$/i.test(sentence)) return [step("prepareIslandMap", { codes: [] })];
  if (/^Players prepare their fleet$/i.test(sentence)) return [step("prepareFleet", { codes: [] })];
  if (/^Prepare the Stormcaller['’]s area with a second quest deck consisting of only stages 2C, 3C, and 4C, as well as the Stormcaller(?: \(see insert\))?$/i.test(sentence)) {
    const codes = named("Stormcaller");
    return codes.length === 0 ? null : [step("prepareStormcallerArea", { codes })];
  }
  if (/^Shuffle each stage 2 card in the quest deck so that their order is random, leaving stage 3 on the bottom$/i.test(sentence)) return [step("shuffleStageTwos", { codes: [] })];
  if ((match = /^Each player chooses a ([A-Z][a-z]+) boon for each of their ship-objectives and attaches it to that ship-objective$/.exec(sentence))) return [{ kind: "eachPlayerChoosesBoon", trait: match[1] ?? "" }];
  if ((match = /^For each (?:ship-objective|character in play), its controller may deal (\d+) damage to it to (?:add 1 resource to a hero['’]s resource pool|reduce their threat by 1)$/i.exec(sentence))) return [step("damageTrade", { codes: [], count: Number(match[1]) })];
  if ((match = /^One player may raise their threat by (\d+) to attach (.+?) to a hero$/i.exec(sentence))) {
    const codes = named(match[2]);
    return codes.length === 0 ? null : [step("threatTrade", { codes, count: Number(match[1]) })];
  }
  if ((match = /^Shuffle (.+?) into the Corsair deck$/i.exec(sentence))) {
    const codes = named(match[1]);
    return codes.length === 0 ? null : [{ kind: "shuffleInto", codes, into: "Corsair deck", set: null }];
  }
  if ((match = /^Add (\d+) copies of Lost Island from the top of the Uncharted deck to the staging area/i.exec(sentence))) {
    const many = MANY.exec(sentence);
    return [step("addFromDeck", { codes: [], count: Number(match[1]), ...(many ? { many: { count: Number(many[1]), from: Number(many[2]) } } : {}) })];
  }
  if ((match = /^Add the top (\d+) locations from the Grotto deck to the staging area, Grotto side faceup/i.exec(sentence))) {
    const many = MANY.exec(sentence);
    return [step("addFromDeck", { codes: [], count: Number(match[1]), ...(many ? { many: { count: Number(many[1]), from: Number(many[2]) } } : {}) })];
  }
  if ((match = /^The first player takes control of (.+?) and attaches (.+?) to him$/i.exec(sentence))) {
    const [who, what] = [named(match[1]), names.codesOf(match[2] ?? "")];
    return who.length === 0 || what.length === 0 ? null : [step("takeControl", { codes: who }), step("attach", { codes: what, to: who })];
  }
  if ((match = /^The first player takes control of (.+?), and the last player takes control of (.+?) \(objective-ally sides? faceup\)$/i.exec(sentence))) {
    const codes = [...named(match[1]), ...named(match[2])];
    return codes.length < 2 ? null : [step("takeControl", { codes })];
  }
  // Trouble in Tharbad prints "The first player takes control of Nalir, as an ally."; The Nîn-in-Eilph and The Antlered Crown print the name alone.
  if ((match = /^The first player takes control of (.+?)(?:, as an ally)?$/i.exec(sentence))) {
    const codes = named(match[1]);
    return codes.length === 0 ? null : [step("takeControl", { codes })];
  }
  // "Attach X to <a card>": the card is any one the scenario can name (Calphon, Captain Sahír, the Raider Flagship), else another pattern reads it.
  if ((match = /^Attach (.+?) to (.+)$/i.exec(sentence)) && named(match[2]).length > 0) {
    const codes = names.codesOf(match[1] ?? "");
    return codes.length === 0 ? null : [step("attach", { codes, to: named(match[2]) })];
  }
  if ((match = /^Flip (.+?) to its ['"“”]Campaign Mode only['"“”] side, then attach (.+?) to it$/i.exec(sentence))) {
    const [flipped, attached] = [named(match[1]), names.codesOf(match[2] ?? "")];
    return flipped.length === 0 || attached.length === 0 ? null : [step("flipToCampaignSide", { codes: flipped }), step("attach", { codes: attached, to: flipped })];
  }
  if ((match = /^Put (.+?) into play under (?:the control of the player with the Dream-chaser|any player['’]s control)$/i.exec(sentence))) {
    const codes = names.codesOf(match[1] ?? "");
    return codes.length === 0 ? null : [{ kind: "putIntoPlay", codes, under: /Dream-chaser/.test(sentence) ? "dreamChaser" : "anyPlayer" }];
  }
  if (/^(?:Then, )?shuffle the encounter deck and discard cards from the top of the encounter deck until X locations with the Aflame keyword are discarded, where X is the number of players in the game$/i.test(sentence)) return [step("discardAflame", { codes: [] })];
  if (/^Then, shuffle the encounter discard pile back into the encounter deck$/i.test(sentence)) return [step("reshuffleDiscard", { codes: [] })];
  if ((match = /^(?:Each|One) player may choose (?:one|a) copy of (.+?)(?: not in the Campaign Pool)? and add it to their hand$/i.exec(sentence)) || (match = /^One player adds (.+?) to their hand$/i.exec(sentence))) {
    const codes = names.allCodesOf(match[1] ?? "");
    return codes.length === 0 ? null : [step("chooseCopies", { codes })];
  }
  if (/^For this game, X is plus 1 for (?:each of those copies|.+)$/i.test(sentence)) return [step("plusOneX", { codes: [] })];
  if ((match = /^Search the encounter deck for 1 copy of (.+?), and add it to the staging area \(\d+ copies instead if there are \d+ or more players in the game\)$/i.exec(sentence)) || (match = /^Add 1 copy of (.+?) to the staging area \(\d+ instead if there are \d+ or \d+ players in the game\)$/i.exec(sentence))) {
    const many = MANY.exec(sentence);
    return [{ kind: "stage", codes: names.codesOf(match[1] ?? ""), perPlayer: null, count: 1, ...(many ? { many: { count: Number(many[1]), from: Number(many[2]) } } : {}) }];
  }
  if ((match = /^Build the encounter deck using only (.+?) encounter sets, setting (.+?) encounter sets aside, out of play(?: \(enemy side faceup\))?$/i.exec(sentence))) {
    return [step("buildDeck", { codes: [], sets: setsOf(match[1] ?? ""), asideSets: setsOf(match[2] ?? "") })];
  }
  if ((match = /^Shuffle the (.+?) encounter sets into one encounter deck and make it the active encounter deck$/i.exec(sentence))) return [step("buildDeck", { codes: [], sets: setsOf(match[1] ?? "") })];
  if ((match = /^Set (.+?) encounter set aside, as an inactive second encounter deck$/i.exec(sentence))) return [step("secondDeck", { codes: [], asideSets: [(match[1] ?? "").trim()] })];
  if (/^Flip over the top-left and bottom-left locations of the Island Map .+ using a resource token to represent which location is active$/i.test(sentence)) return [step("islandMapStart", { codes: [] })];
  if ((match = /^Add (.+?) to the staging area and attach (.+?) to it, guarded$/i.exec(sentence))) {
    const [staged, attached] = [names.codesOf(match[1] ?? ""), names.codesOf(match[2] ?? "")];
    return staged.length === 0 || attached.length === 0 ? null : [{ kind: "stage", codes: staged, perPlayer: null, count: 1 }, step("attach", { codes: attached, to: staged })];
  }
  if ((match = /^Shuffle (.+?) together and place one facedown under each (.+?) location, as secrets$/i.exec(sentence))) {
    const codes = names.allCodesOf(match[1] ?? "");
    return codes.length === 0 ? null : [step("secrets", { codes })];
  }
  if ((match = /^If ["“]([A-Z][\p{L}'’ -]+?) returned,?["”],? put him into play under any player['’]s control$/u.exec(sentence))) {
    const codes = named(match[1]);
    return codes.length === 0 ? null : [step("putIntoPlayIfLogged", { codes })];
  }
  if (/^Flip this card(?: over)?$/i.test(sentence)) return [step("flipCampaignCard", { codes: [] })];
  if (/^Search the encounter deck for a Dol Amroth objective of your choice and add it to the staging area$/i.test(sentence)) return [step("searchChoice", { codes: [] })];
  if (/^Then, shuffle the encounter deck and resolve the Guarded keyword on that objective$/i.test(sentence)) return [step("resolveGuarded", { codes: [] }), { kind: "shuffleEncounterDeck" }];
  return null;
}

export function parseSetup(text: string, names: NameIndex, set: (name: string) => string | null = () => null): ParsedSetup {
  const clauses: SetupClause[] = [];
  const unread: string[] = [];
  const searches: { sentence: string; codes: string[] }[] = [];
  const sentences = sentencesOf(text.replace(/^(?:Before Player )?Setup:\s*/i, "")).map((raw) => raw.replace(/\.$/, ""));
  for (const [index, sentence] of sentences.entries()) {
    let match: RegExpExecArray | null;
    const campaignStep = readDreamChaser(sentence, names) ?? readEredMithrin(sentence, names, clauses) ?? readAngmarAwakened(sentence, names, clauses) ?? readTwoTowers(sentence, names) ?? readReturnOfTheKing(sentence, names) ?? readCycles(sentence, names, clauses, sentences.slice(index + 1));
    if (campaignStep) {
      clauses.push(...campaignStep);
    } else if ((match = /^Set (all copies of |each copy of )?(.+?) aside,? out of play$/i.exec(sentence))) {
      clauses.push({ kind: "aside", codes: names.codesOf(match[2] ?? ""), allCopies: match[1] !== undefined });
    } else if ((match = /^Search the encounter deck for (?:\d+ )?(?:cop(?:y|ies) of )?(.+?),? and add them to the staging area$/i.exec(sentence)) && /\bcopy of\b/i.test(sentence)) {
      // "1 copy of the Forest Spider and 1 copy of the Old Forest Road": one copy of each, found and staged.
      clauses.push({ kind: "stage", codes: names.codesOf(match[1] ?? ""), perPlayer: null, count: 1 });
    } else if ((match = /^Search the encounter deck for the (\d+|an?|one) objective cards?, reveal and place them in the staging area$/i.exec(sentence))) {
      clauses.push({ kind: "searchObjectives", count: amount(match[1]) });
    } else if ((match = /^Search the encounter deck for (.+)$/i.exec(sentence)) && isNameList(names.without(match[1] ?? ""))) {
      // A bare list of names ("1 copy of X and Y", "X, Y, and Z"); a longer sentence is unread.
      searches.push({ sentence, codes: names.codesOf(match[1] ?? "") });
      clauses.push({ kind: "search", codes: names.codesOf(match[1] ?? "") });
    } else if ((match = /^Add (.+?) to the staging area and set (.+?) aside,? out of play$/i.exec(sentence))) {
      clauses.push({ kind: "stage", codes: names.codesOf(match[1] ?? ""), perPlayer: null, count: 1 });
      clauses.push({ kind: "aside", codes: names.codesOf(match[2] ?? ""), allCopies: false });
    } else if ((match = /^(?:Also, )?place (.+?) face up but out of play, alongside the quest deck$/i.exec(sentence))) {
      clauses.push({ kind: "aside", codes: names.codesOf(match[1] ?? ""), allCopies: false });
    } else if ((match = /^(?:Then, )?shuffle the encounter deck, and attach (\d+|an?|one) encounter(?: cards?)? to each objective card$/i.exec(sentence))) {
      clauses.push({ kind: "shuffleEncounterDeck" });
      clauses.push({ kind: "attachEncounterToObjectives", count: amount(match[1]) });
    } else if ((match = /^Each player reveals (\d+|an?|one) cards? from the top of the encounter deck, and adds it to the staging area$/i.exec(sentence))) {
      clauses.push({ kind: "eachPlayerReveals", count: amount(match[1]) });
    } else if ((match = /^Put (.+?) into play$/i.exec(sentence))) {
      clauses.push({ kind: "putIntoPlay", codes: names.codesOf(match[1] ?? "") });
    } else if ((match = /^Attach (.+?) to a hero of the first player's choice$/i.exec(sentence)) ?? (match = /^The first player attaches (.+?) to one of his heroes$/i.exec(sentence))) {
      clauses.push({ kind: "attachChosen", codes: names.codesOf(match[1] ?? ""), who: "firstPlayer" });
    } else if ((match = /^Each player chooses (?:1|one) ([A-Z][a-z]+) boon attachment and attaches it to one of their heroes$/.exec(sentence))) {
      clauses.push({ kind: "eachPlayerChoosesBoon", trait: match[1] ?? "" });
    } else if ((match = /^Shuffle (.+?) into the encounter deck and add it to the Campaign Pool$/i.exec(sentence))) {
      clauses.push({ kind: "shuffleInto", codes: names.codesOf(match[1] ?? ""), into: "encounter deck", set: null });
      clauses.push({ kind: "addToCampaignPool", codes: names.codesOf(match[1] ?? "") });
    } else if ((match = /^Add (.+?) (?:and each attached [A-Z][a-z]+ )?to the Campaign Pool$/i.exec(sentence)) || (match = /^Add each copy of (.+?) in a player's hand to the Campaign Pool$/i.exec(sentence))) {
      clauses.push({ kind: "addToCampaignPool", codes: names.codesOf(match[1] ?? "") });
    } else if ((match = /^Each player adds (\d+|an?|one) cop(?:y|ies) of (.+?) to their hand after drawing their starting hand \(including taking a mulligan\)$/i.exec(sentence))) {
      clauses.push({ kind: "addToHandAfterMulligan", codes: names.codesOf(match[2] ?? ""), count: amount(match[1]) });
    } else if (/^(?:Then, )?shuffle the encounter deck$/i.test(sentence)) {
      clauses.push({ kind: "shuffleEncounterDeck" });
    } else if ((match = /^Add (.+?) to the staging area and make (.+?) the active location$/i.exec(sentence))) {
      clauses.push({ kind: "stage", codes: names.codesOf(match[1] ?? ""), perPlayer: null, count: amount(/^(\d+|an?|one) /i.exec(match[1] ?? "")?.[1]) });
      clauses.push({ kind: "active", codes: names.codesOf(match[2] ?? "") });
    } else if ((match = /^Add (.+?) and (\d+|an?|one) (.+?) per player to the staging area$/i.exec(sentence))) {
      clauses.push({ kind: "stage", codes: names.codesOf(match[1] ?? ""), perPlayer: null, count: 1 });
      clauses.push({ kind: "stage", codes: names.codesOf(match[3] ?? ""), perPlayer: amount(match[2]), count: 0 });
    } else if ((match = /^Add (.+?) to the staging area and place (\d+) damage tokens on it$/i.exec(sentence))) {
      clauses.push({ kind: "stage", codes: names.codesOf(match[1] ?? ""), perPlayer: null, count: 1 });
      clauses.push({ kind: "damageOn", codes: names.codesOf(match[1] ?? ""), amount: Number(match[2]) });
    } else if ((match = /^Add (?:the burden (?:objective|treachery) cards )?(.+?) to the staging area$/i.exec(sentence))) {
      clauses.push({ kind: "stage", codes: names.codesOf(match[1] ?? ""), perPlayer: null, count: amount(/^(\d+|an?|one) /i.exec(match[1] ?? "")?.[1]) });
    } else if ((match = /^Attach (.+?) to the Ring-bearer$/i.exec(sentence))) {
      clauses.push({ kind: "attachRingBearer", codes: names.codesOf(match[1] ?? "") });
    } else if ((match = /^Shuffle each burden card from the (.+?) burden set into a Burden deck$/i.exec(sentence))) {
      clauses.push({ kind: "shuffleInto", codes: [], into: "burden deck", set: match[1] ?? null });
    } else if ((match = /^Shuffle (?:the burden treachery cards )?(.+?) into the encounter deck$/i.exec(sentence))) {
      clauses.push({ kind: "shuffleInto", codes: names.codesOf(match[1] ?? ""), into: "encounter deck", set: null });
    } else if ((match = /^Set the Ring-bearer's life at (\d+)$/i.exec(sentence))) {
      clauses.push({ kind: "lifeSet", amount: Number(match[1]) });
    } else if ((match = /^Each player adds (\d+|an?|one) different locations? to the staging area$/i.exec(sentence))) {
      clauses.push({ kind: "eachPlayerAddsLocation", count: amount(match[1]) });
    } else if (/^Shuffle the encounter deck$/i.test(sentence)) {
      clauses.push({ kind: "shuffleEncounterDeck" });
    } else if (/^Each player may change hero cards he controls without incurring the \+1 threat penalty$/i.test(sentence)) {
      clauses.push({ kind: "waivePenalty" });
    } else if ((match = /^The players have earned the boon cards: (.+)$/i.exec(sentence))) {
      clauses.push({ kind: "earned", codes: names.codesOf(match[1] ?? "") });
    } else if ((match = /^Each player chooses one and adds it to his hand$/i.exec(sentence))) {
      clauses.push({ kind: "choose", codes: [], who: "eachPlayer", attach: false });
    } else if (/^If any of those boon cards remain unchosen, shuffle them into the first player's deck$/i.test(sentence)) {
      clauses.push({ kind: "leftoverIntoFirstPlayerDeck" });
    } else if ((match = /^Starting with the first player, each player chooses 1 of the following boon cards: (.+?), and attaches it to a hero he controls$/i.exec(sentence))) {
      clauses.push({ kind: "choose", codes: names.codesOf(match[1] ?? ""), who: "eachPlayer", attach: true });
    } else if (/^The chosen boon cards have been earned by the players$/i.test(sentence)) {
      // Said once after a choice; the choice clause above carries the earning.
    } else unread.push(sentence);
  }
  void set;
  // "Search the encounter deck for X" only finds a card: a later clause must place every card it finds, else the sentence is
  // reported unread and the scenario stays unbuilt.
  const placing = new Set<SetupClause["kind"]>(["stage", "aside", "active", "attachChosen", "attachRingBearer", "putIntoPlay", "shuffleInto", "choose", "addToCampaignPool"]);
  const placed = new Set(clauses.flatMap((clause) => (placing.has(clause.kind) && "codes" in clause ? clause.codes : [])));
  for (const search of searches) if (search.codes.length === 0 || search.codes.some((code) => !placed.has(code))) unread.push(search.sentence);
  return { clauses, unread };
}
