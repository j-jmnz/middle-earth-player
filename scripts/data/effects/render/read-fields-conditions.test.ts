import { describe, expect, it } from "vitest";

import { BURGLE_CONDITION_SAMPLES, conditionTemplates, ERECH_CONDITION_SAMPLES, SACK_CONDITION_SAMPLES, FOG_CONDITION_SAMPLES, INVESTIGATION_CONDITION_SAMPLES, ESCAPE_CONDITION_SAMPLES, GUARDIAN_CONDITION_SAMPLES, LONG_DARK_CONDITION_SAMPLES, renderCondition, SHARED_CONDITION_SAMPLES } from "./conditions.ts";
import { FAMILY_CONDITION_SAMPLES } from "./families.ts";
import type { Obj } from "./kit.ts";
import { checkPiece, type Render } from "./read-fields-piece.ts";

describe("effects render read fields, conditions", () => {
  const SAMPLES: Readonly<Record<string, readonly Obj[]>> = {
    sourceIn: [{ kind: "sourceIn", zone: "staging" }],
    less: [{ kind: "less", left: 2, right: 3 }],
    subjectExplored: [{ kind: "subjectExplored" }],
    x: [{ kind: "x", min: 2 }],
    shadowBlank: [{ kind: "shadowBlank" }],
    attackDestroyed: [{ kind: "attackDestroyed" }],
    namedFlag: [{ kind: "namedFlag", name: "A Card", stat: "blankText" }],
    flag: [{ kind: "flag", stat: "blankText", holder: "seat", is: false }, { kind: "flag", stat: "refreshOnce", holder: "table" }, { kind: "flag", stat: "progressPlacedHere", is: false }],
    canPick: [{ kind: "canPick", pick: { type: "hero", control: "you" } }],
    optionTaken: [{ kind: "optionTaken", id: "penalty" }],
    attackedThisPhase: [{ kind: "attackedThisPhase", name: "A Card" }],
    phase: [{ kind: "phase", is: "combat" }],
    phaseEnded: [{ kind: "phaseEnded", is: "Quest" }],
    round: [{ kind: "round", is: 1 }],
    hasEngaged: [{ kind: "hasEngaged", trait: "Orc" }],
    exhausted: [{ kind: "exhausted", code: "12345", is: true }],
    hostNamed: [{ kind: "hostNamed", name: "Aragorn" }],
    exhaustedNamed: [{ kind: "exhaustedNamed", name: "The One Ring", is: true }],
    count: [{ kind: "count", pick: { type: "hero", control: "you" }, min: 1, max: 3 }, { kind: "count", pick: { type: "enemy", control: "any" }, min: 1, perPlayer: true }],
    threat: [{ kind: "threat", min: 20, max: 30 }],
    allMatch: [{ kind: "allMatch", of: { type: "hero", control: "you" }, match: { type: "hero", control: "you", sphere: "tactics" } }],
    questKeywords: [{ kind: "questKeywords", is: false }, { kind: "questKeywords", is: true }],
    questKeyword: [{ kind: "questKeyword", keyword: "siege", is: false }, { kind: "questKeyword", keyword: "battle", is: true }],
    inPlay: [{ kind: "inPlay", code: "12345", is: true }],
    faceUp: [{ kind: "faceUp", side: "B" }],
    firstPlayer: [{ kind: "firstPlayer" }, { kind: "firstPlayer", is: false }],
    lastPlayer: [{ kind: "lastPlayer" }],
    otherPlayer: [{ kind: "otherPlayer" }],
    handHasCard: [{ kind: "handHasCard" }],
    undefended: [{ kind: "undefended" }, { kind: "undefended", is: false }],
    questSucceeded: [{ kind: "questSucceeded" }],
    questFailed: [{ kind: "questFailed" }],
    logged: [{ kind: "logged", line: "A line", is: false }],
    onStage: [{ kind: "onStage", stage: 2 }],
    onDial: [{ kind: "onDial", code: "145016" }],
    canAttachToDial: [{ kind: "canAttachToDial", code: "145016" }],
    pursuit: [{ kind: "pursuit", min: 3, max: 6 }],
    tokens: [{ kind: "tokens", code: "09072", min: 1, perPlayer: true }, { kind: "tokens", code: "300086", min: 2, perPlayer: true, plus: 1 }],
    currentQuest: [{ kind: "currentQuest", is: "side" }, { kind: "currentQuest", is: "self" }, { kind: "currentQuest", is: "other" }, { kind: "currentQuest", is: "host" }],
    questLeads: [{ kind: "questLeads" }],
    enemyInPlay: [{ kind: "enemyInPlay", trait: "Troll", other: true, is: true }, { kind: "enemyInPlay", is: false }],
    discardedHasShadowOrTentacle: [{ kind: "discardedHasShadowOrTentacle" }],
    firstLetterMatches: [{ kind: "firstLetterMatches" }],
    inVictory: [{ kind: "inVictory", code: "04065", is: true }, { kind: "inVictory", code: "04072", is: false }],
    questProgressNoted: [{ kind: "questProgressNoted", is: true, min: 10 }, { kind: "questProgressNoted", is: false }],
    currentQuestProgress: [{ kind: "currentQuestProgress", is: "some" }, { kind: "currentQuestProgress", is: "none" }],
    defendingAgainst: [{ kind: "defendingAgainst", trait: "Undead" }],
    holderExhausted: [{ kind: "holderExhausted" }],
    codeExhausted: [{ kind: "codeExhausted", code: "131079", is: true }, { kind: "codeExhausted", code: "131079", is: false }],
    holderEngaged: [{ kind: "holderEngaged" }, { kind: "holderEngaged", seat: 1 }],
    versusDefender: [{ kind: "versusDefender", maxHitPoints: 2, maxWillpower: 1, ally: true }],
    attacking: [{ kind: "attacking", card: "host", enemy: { type: "enemy", control: "any" }, notEnemy: { type: "enemy", control: "any" }, alone: true, ranged: true }],
    timeOfDay: [{ kind: "timeOfDay", is: "day" }, { kind: "timeOfDay", is: "night" }],
    safeActive: [{ kind: "safeActive", is: true }, { kind: "safeActive", is: false }],
    setAsideHas: [{ kind: "setAsideHas", code: "10183" }],
    searchable: [{ kind: "searchable", trait: "Troll", type: "enemy", code: "10074", deckOnly: true, victory: true }],
    stageProgress: [{ kind: "stageProgress", min: 5 }, { kind: "stageProgress", min: 5, perStartedPlayer: true }],
    victoryPoints: [{ kind: "victoryPoints", min: 20 }],
    firstTreachery: [{ kind: "firstTreachery" }],
    firstEnemy: [{ kind: "firstEnemy" }],
    underworldReleased: [{ kind: "underworldReleased" }],
    deckEmpty: [{ kind: "deckEmpty" }],
    encounterCanReveal: [{ kind: "encounterCanReveal" }],
    attachedToHero: [{ kind: "attachedToHero", code: "05019", is: true }, { kind: "attachedToHero", code: "05019", is: false }],
    hitPointsLeft: [{ kind: "hitPointsLeft", code: "09033" }],
    committedThisRound: [{ kind: "committedThisRound" }],
    pileHas: [{ kind: "pileHas", pile: "harad", min: 1, max: 3 }],
    facedownUnder: [{ kind: "facedownUnder", code: "144027", min: 3, max: 8, players: true }],
    soleAttacker: [{ kind: "soleAttacker" }],
    lastFortitudeFailed: [{ kind: "lastFortitudeFailed" }],
    ...ESCAPE_CONDITION_SAMPLES,
    ...BURGLE_CONDITION_SAMPLES,
    ...ERECH_CONDITION_SAMPLES,
    ...SACK_CONDITION_SAMPLES,
    ...FOG_CONDITION_SAMPLES,
    ...INVESTIGATION_CONDITION_SAMPLES,
    ...GUARDIAN_CONDITION_SAMPLES,
    ...LONG_DARK_CONDITION_SAMPLES,
    ...SHARED_CONDITION_SAMPLES,
    ...FAMILY_CONDITION_SAMPLES,
    lastFortitudePassed: [{ kind: "lastFortitudePassed" }],
    fortitudeFailed: [{ kind: "fortitudeFailed", scope: "round", who: "any" }],
    hostControlledByActor: [{ kind: "hostControlledByActor" }],
    captives: [{ kind: "captives", min: 1, max: 2, of: "actor" }],
    engagedThisRound: [{ kind: "engagedThisRound", is: false }, { kind: "engagedThisRound", is: true, anySeat: true }],
    matches: [{ kind: "matches", card: "picked", pick: { type: "enemy", control: "any" }, inPlay: false, inStaging: true }, { kind: "matches", card: "self", inPlay: true }, { kind: "matches", card: "self", inStaging: false }, { kind: "matches", card: "attacker", inEngagement: true, affectable: true }],
    controls: [{ kind: "controls", code: "12345" }, { kind: "controls", code: "12345", who: "anyPlayer" }],
    freeOfEncounters: [{ kind: "freeOfEncounters" }],
    // The combinators are not in the table: renderCondition words them.
    not: [{ kind: "not", condition: { kind: "firstPlayer" } }],
    all: [{ kind: "all", conditions: [{ kind: "firstPlayer" }, { kind: "otherPlayer" }] }],
    any: [{ kind: "any", conditions: [{ kind: "firstPlayer" }, { kind: "otherPlayer" }] }],
  };
  const render: Render = (value, ctx) => renderCondition(value, ctx);

  it("has a sample for every condition kind with a template", () => {
    expect(Object.keys(SAMPLES).filter((kind) => !["not", "all", "any"].includes(kind)).sort()).toEqual(Object.keys(conditionTemplates()).sort());
  });

  it("says every field a template claims", () => {
    const found = Object.entries(SAMPLES).map(([kind, samples]) => [kind, checkPiece(render, samples)] as const);
    expect(found.filter(([, result]) => result.hidden.length > 0 || result.unsampled.length > 0 || result.unclaimed.length > 0)).toEqual([]);
  });
});
