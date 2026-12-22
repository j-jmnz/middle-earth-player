import type { AlepStandaloneStep } from "../fan-made/setup-steps-alep.ts";
import type { FellSummerStep } from "../fan-made/setup-steps-fell-summer.ts";

// Dream-chaser (docs/scenarios/dream-chaser.md, Dream-chaser): the Setup steps of its stage 1A and campaign cards. Every one is quoted from a
// ledger line (data/printed/dream-chaser.json) and names the cards (and, for the deck steps, the encounter sets) it moves; the build checks
// that each card the load list puts in a pile is placed by one of them, the engine families of phases 39 to 48 run them.
export type SetupStep = AlepStandaloneStep
  | FellSummerStep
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
