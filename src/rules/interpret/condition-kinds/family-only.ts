// Condition kinds a family's own hook answers before the table (interpret/family-hooks.ts: south, black-gate, burgle, captured, armies, wilderland and the others): the entries only complete the table, so a hook that declines reads false.
import type { ConditionHandlers } from "../condition-scope.ts";

const no = (): boolean => false;

export const familyOnlyHandlers = {
  noneDiscarded: no, lastPlayer: no, logged: no, treasuresLogged: no, beldisBox: no, cavesDeck: no, pileHas: no, facedownUnder: no, questDeck: no, soleAttacker: no, captives: no, discardedHasShadowOrTentacle: no, firstLetterMatches: no,
  eventsPlayedThisRound: no, sideQuestDefeated: no, attackedThisPhase: no, optionTaken: no, namedFlag: no, discoverUnavailable: no, investigateIgnored: no, investigationTop: no, encounterPlacedOnStage: no, playerUnengaged: no, hasWizardry: no, questProgressNoted: no, committedThisRound: no, guardianCanChange: no, onDial: no, canAttachToDial: no, embassy: no, lastFortitudeFailed: no, lastEscapeFailed: no, lastEscapePassed: no, lastLocateFailed: no, lastLocatePassed: no, hasPass: no, playerWithoutReady: no, drew: no, thenResolves: no, engagedWithLastPlayer: no, firstTreachery: no, firstEnemy: no, underworldReleased: no, deckEmpty: no, lastFortitudePassed: no, captured: no, fortitudeFailed: no, hostControlledByActor: no, currentQuest: no, currentQuestProgress: no, questLeads: no, hitPointsLeft: no, timeOfDay: no, safeActive: no, allAtStage: no, setAsideHas: no, exploredPending: no, night: no, encounterDeckEmpty: no, encounterCanReveal: no, bagginsTravel: no, riddle: no,
  burgleSucceeded: no, burgleFailed: no, burgling: no, burgleCanDiscard: no, shadowBurgle: no, bagginsAtLeast: no, encounterTop: no,
  // The captured family answers versusVictoryTrait (families/captured/values.ts); holderExhausted is a stat condition, read where the stat is (core/modified-stat.ts).
  versusVictoryTrait: no, holderExhausted: no, holderEngaged: no, codeExhausted: no,
  // The armies family's hook answers these.
  stagesComplete: no, stageIsCurrent: no, stageNoProgress: no,
  // The haradrim family's hook answers these.
  stageInPlayWholeRound: no, locationExploredThisRound: no, raisedThreatThisRound: no, temperature: no, threatAboveWillpower: no, everySeatHasAlly: no, orcsStage: no,
  // The alep-standalone family's hook answers the region conditions (families/alep-standalone/index.ts).
  threatAboveEngagement: no, currentRegionIs: no, movedBetween: no, mapEasy: no, siege: no, hobbit: no, mirror: no, regionHasToken: no, shadowEffectDealt: no,
  // The mordor family's hook answers these (families/mordor/outnumber.ts, guard.ts).
  controlsOutnumberStaging: no, circuit: no,
  // The poison family's hook answers canPoisonAllHeroes, the nightmare family's playedAllyThisPhase.
  canPoisonAllHeroes: no, playedAllyThisPhase: no,
  // The eorl family's hook answers cave (families/eorl/caves/condition.ts), discardShift and playerCardGains (families/eorl/havens/condition.ts).
  cave: no, discardShift: no, playerCardGains: no, isen: no,
  // The player-objectives family's hook answers optedIn.
  optedIn: no, eachInSecrecy: no,
  // The fellsummer family's hook answers the fell* kinds (families/fellsummer/conditions.ts).
  fellAttributeRoom: no, fellMainQuestLeft: no, fellUnderLimit: no, fellActiveThreat: no, fellGiftedAttach: no, fellOtherControlsSubject: no, fell: no,
  // The alliance family's hook answers allianceMore (families/alliance/index.ts).
  allianceMore: no,
} satisfies Partial<ConditionHandlers>;
