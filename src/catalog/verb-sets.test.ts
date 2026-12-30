import { describe, expect, it } from "vitest";

import { collectionVerbs, setupRoleVerbs, setupRunVerbs, verbsRunningInFrame } from "./verb-sets.ts";

// The verbs of each flag, as src/rules/combat/shadow.ts, src/rules/families/quest/setup.ts and src/campaign/world.ts listed them by name before each schema entry carried its flag.
const sorted = (verbs: ReadonlySet<string>) => [...verbs].sort();

describe("verb flags", () => {
  it("mark exactly the verbs a Shadow effect runs in a frame for", () => {
    expect(sorted(verbsRunningInFrame())).toEqual(["AssignDamage", "BrandywineAdderDiscard", "BrandywineClearForSarnFord", "BrandywineRemoveRaftTokens", "BreePlaceOnTown", "Choose", "DamageExhaustedDiscardAttachment", "DamageMainQuest", "DiscardBottom", "DiscardCostAtLeast", "DiscardEncounterTop", "DiscardForLastGasp", "DiscardFromDeck", "DiscardMostAttachments", "DiscardOrRetreat", "Each", "EngageOrGrapple", "EscapeTest", "FangsPickSeat", "FangsRevealBree", "FangsSearchHighestAttack", "FangsTurnOver", "ForEachPlayer", "HealMainQuest", "ImmediateAttack", "InvestigateRumors", "LocateTest", "OrderForced", "Pick", "PickDiscardTop", "PickSideQuestInEncounter", "PiesAttackForFood", "PiesExchangeFood", "PiesRefillFood", "RacingTest", "Repeat", "ResolveActiveTravel", "ResolveGrapple", "ResolveGrappleEach", "ResolveHeldShadowEffects", "ResolveShadowEffect", "ResolveWhenRevealed", "ResolveWhenRevealedOf", "Retreat", "ReturnToStaging", "RevealCard", "RevealEncounter", "RevealEnemies", "RevealFacedownGuard", "RevealFacedownUnder", "RevealFaceupUnder", "RevealPowerOfMordor", "RevealTopEnemies", "Sack", "SearchMove", "SearchReveal", "SearchToStaging", "SpreadMainQuestDamage", "SundownPutFromHand", "SundownRevealWolf", "SundownTakeChicken", "SundownTradeChicken", "SundownTriggerFowl", "SundownTriggerTime", "TakeFromUnderPicked", "TriggerLastGasp", "TriggerLost", "TurnHiddenCard"]);
  });

  it("mark exactly the verbs that make a quest card's Setup run", () => {
    expect(sorted(setupRunVerbs("top"))).toEqual(["AddTimeCounters", "AnnounceAddedToStaging", "AssembleMap", "AttachRandomCaptives", "AttachSetAside", "BrandywineTakeRafts", "BuildCircuit", "BuildInvestigationDeck", "BuildQuickDeck", "BuildSecondDeck", "BuildStages", "BuildUnderworldDeck", "ChooseModuleObjectives", "ChooseQuestStage", "CreateOutOfPlayDecks", "CreateRiddleArea", "CreateStagePiles", "DiscardUntilAflame", "DiscardUntilEnemies", "FangsBreeDeck", "FormPile", "GuardGollum", "HideOneAside", "HideRandomLoot", "HideSuspectAndHideout", "MoveHeroesToStaging", "NoteEncounterDiscards", "PlaceCircuitObjectives", "PlaceDamageOn", "PlaceInRiddleArea", "PlacePowerCardUnderSideQuests", "PlaceWardensUnderCamps", "PrepareFleet", "PrepareGrottoDeck", "PrepareIslandMap", "PrepareSackDeck", "PrepareUnchartedDeck", "PutNightObjective", "PutSetAsideInPlay", "RevealRandomSetAside", "SearchToStaging", "SetTemperature", "SetUpCavesMap", "SetUpClues", "ShuffleIntoOutOfPlayDecks", "ShufflePile", "ShuffleStagedCodes", "StackUnder", "StageRandomGuardedPair", "SundownBuildWolfDeck", "TakeControlOfSetAside", "TakeLoggedCaptives", "TopUpResources"]);
    expect(sorted(setupRunVerbs("inForEachPlayer"))).toEqual(["AttachToDial", "HeroesGainResources", "LimitDeckSize", "PiesTakeFood", "PlaceDeckCardsUnder", "PrepareCapturedDeck", "Reanimate", "RevealEncounter", "SearchMove", "ShuffleSetAsideIntoEncounterDeck", "SundownPutFromHand", "SundownTakeChicken", "SundownTradeChicken", "TakeObjectiveAlly", "TakeObjectiveHero", "TrimDeck"]);
    expect(sorted(setupRunVerbs("inChoose"))).toEqual(["ShuffleCopyIntoEachDeck"]);
    expect(sorted(setupRunVerbs("inEach"))).toEqual(["GuardObjective"]);
  });

  it("mark exactly the verbs the start deals in Setup", () => {
    expect(sorted(setupRoleVerbs("dealt"))).toEqual(["AddToStaging", "AddToStagingWithResources", "AttachToRingBearer", "PlaceTokensOnCampaignCard", "PutObjectiveAllyIntoPlay", "SetAside", "SetAsideEachPlayer", "SetAsideHeroWithAttachments", "SetAsideLogged"]);
  });

  it("mark exactly the verbs the start resolves after the quest card's Setup", () => {
    expect(sorted(setupRoleVerbs("afterSetup"))).toEqual(["AttachNewTo", "AttachSetAsideTo", "AttachToHeroWith", "FitShips", "FlipSetAside", "FlipStormcaller", "PlaceLoggedDamageOn", "PlaceLoggedHeroDamage", "PlaceSecrets", "PutSetAsideInPlay", "PutTrust", "RaiseThreatToAttach", "SearchGuardForTreasure", "ShuffleIntoPile", "TradeDamageForResources", "TradeDamageForThreat", "TradeShipDamage"]);
  });

  it("mark exactly the verbs the start resolves between the quest card's Setup and its When Revealed", () => {
    expect(sorted(setupRoleVerbs("beforeReveal"))).toEqual(["CaptureFromDeck", "SetAsideCapturedBoons"]);
  });

  it("mark exactly the verbs that reach into the collection", () => {
    expect(sorted(collectionVerbs("hero"))).toEqual(["AttachCollectionHero", "SwapHero", "TakeHeroFromCollection"]);
    expect(sorted(collectionVerbs("card"))).toEqual(["BuildWaveDeck", "FlipEnemyToHero", "FlipHeroToEnemy", "ShuffleIntoEncounterDeck", "TakeCardFromCollection"]);
    expect(sorted(collectionVerbs("event"))).toEqual(["AddEventsToHand"]);
    expect(sorted(collectionVerbs("attachment"))).toEqual(["AttachFromCollection", "TakeAttachmentFromCollection", "TakeGuardedFromCollection"]);
    expect(sorted(collectionVerbs("treasure"))).toEqual(["AttachRandomTreasure", "ChooseRandomTreasure", "ClaimRandomTreasure", "SearchGuardForTreasure"]);
  });
});
