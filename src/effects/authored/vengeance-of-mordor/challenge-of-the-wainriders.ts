import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

import { AUTHORED_EFFECTS as THE_BATTLE_OF_THE_PELENNOR_FIELDS } from "../return-of-the-king/the-battle-of-the-pelennor-fields.ts";
import { AUTHORED_EFFECTS as THE_WIZARDS_QUEST } from "../standalone-scenarios/the-wizards-quest.ts";
import { AUTHORED_EFFECTS as WRATH } from "./wrath-and-ruin.ts";
import { copyLine, withCopies } from "../reprint.ts";

// Records for Challenge of the Wainriders (Vengeance of Mordor part 6, no campaign card): the six race stages, The Wainriders and The Challengers, Wainrider Champion and the Easterling, location and treachery cards of the scenario. Every line is read from the scan ledger
// (data/printed/vengeance-of-mordor.json); the readings are in docs/scenarios/vengeance-of-mordor/challenge-of-the-wainriders.md (Readings). The circuit (the six stages, the two objectives and their steps, the damage on The Wainriders' stage) and the racing X tests are the engine's
// (families/mordor/circuit.ts, race.ts, held while the table holds `circuit`); the record of a stage holds its Race constants and its Forced effect: the racing test, what a failed test does, and AdvanceChallengers last, so the test always resolves first (vom.racing-x-tests-example).
// Rules: rr.forced, rr.constant-ability, rr.engaged, rr.staging-area, rr.shadow-effects, rr.attachment-cards, rr.damage, rr.cancel, rr.travel, rr.reveal, rr.first-player, rr.the-word-choose, rr.then, faq.enemy-attacks-outside-combat, vom.the-circuit, vom.race-keyword, vom.racing-x-tests (data/rules/entries.json)
const CHAMPION: PickSpec = { type: "enemy", control: "any", staging: true, names: ["Wainrider Champion"] };
const CHAMPION_PICKED: Instruction = { verb: "Pick", pick: CHAMPION };
const CHAMPION_ABLE: Condition = { kind: "canPick", pick: CHAMPION };
const AHEAD: Condition = { kind: "circuit", is: "ahead" };
const SAME_STAGE: Condition = { kind: "circuit", is: "sameStage" };
const FAILED: Condition = { kind: "circuit", is: "raceFailed" };
const PASSED: Condition = { kind: "circuit", is: "racePassed" };
const NOT_FIRST_PLAYER: Condition = { kind: "not", condition: { kind: "firstPlayer" } };
// "If this attack destroys a character": the attack's X is the characters it destroyed.
const DESTROYED_A_CHARACTER: Condition = { kind: "x", min: 1 };
const THIS_ENEMY: PickSpec = { type: "enemy", control: "any", isSource: true };
// "After ~ attacks and destroys a character": the character's destruction by the attack names the attacking enemy as the other card, and `isSource` keeps it to the copy that attacked.
const DESTROYS_A_CHARACTER = { trigger: "characterDestroyedByAttack", subject: { type: "character", control: "any" }, condition: { kind: "matches", card: "other", pick: THIS_ENEMY } } as const satisfies Partial<Effect>;
type Each = Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"];
const EACH_PLAYER = (instructions: Each): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
const FLAG = (stat: "wainridersAdvance" | "circuitEnds"): Instruction => ({ verb: "ModifyStat", stat, amount: 1, until: "whileSourceInPlay", target: "self" });
type Damage = Extract<Instruction, { verb: "PlaceWainridersDamage" }>;
const DAMAGE_STAGE = (amount: Damage["amount"]): Damage => ({ verb: "PlaceWainridersDamage", amount });
// "Each player discards an ally he controls": each player picks one of his allies; with none nothing is discarded.
const OWN_ALLY: PickSpec = { type: "ally", control: "you" };
// A Wainrider Chariot goes on a non-unique Easterling enemy in play (staged or engaged) with no Chariot on it; the first player chooses among them.
// A player with no ally to discard discards nothing: the pick and the discard both wait for an ally.
const FAILED_WITH_ALLY: Condition = { kind: "all", conditions: [FAILED, { kind: "canPick", pick: OWN_ALLY }] };
const CHARIOT_HOST: PickSpec = { type: "enemy", control: "any", staging: true, trait: "Easterling", nonUnique: true, hasAttachment: { names: ["Wainrider Chariot"], none: true }, who: "firstPlayer" };
const CAN_HOST: Condition = { kind: "canPick", pick: CHARIOT_HOST };

// A race stage. B:1: Race, 4 more quest points for each player; the stage is never advanced by the quest (the circuit moves The Challengers) and takes progress without a limit. B:2: the Forced effect: the racing test, its failure effect, then The Challengers moves on.
const STAGE_TEST = (code: string, test: Omit<Extract<Instruction, { verb: "RacingTest" }>, "verb" | "base" | "perStageDone">, failed: readonly Instruction[], extra: readonly Instruction[] = [], finishWhen?: Condition): Effect => ({
  id: `${code}:forced:1`,
  cardCode: code,
  lines: [`${code}:B:2`],
  timing: "forced",
  trigger: "raceStageDefeated",
  subject: "self",
  instructions: [{ verb: "RacingTest", ...test, base: 1, perStageDone: true }, ...failed.map((instruction) => ({ ...instruction, when: FAILED }) as Instruction), ...extra, finishWhen ? { verb: "FinishRaceStage", when: finishWhen } : { verb: "FinishRaceStage" }],
});

export const AUTHORED_EFFECTS: readonly Effect[] = withCopies(
  [
    // 22064 The Wainriders. A:1: the objective advances while the damage on its stage is at least the stage's quest points (the engine's settle sweep; the excess goes on the next stage). A:2: at the end of the quest phase X damage on its stage, X the total Threat of the enemies in the staging area.
    { id: "22064:constant:1", cardCode: "22064", lines: ["22064:A:1"], timing: "constant", instructions: [FLAG("wainridersAdvance")] },
    { id: "22064:forced:1", cardCode: "22064", lines: ["22064:A:2"], timing: "forced", trigger: "endOfPhase", condition: { kind: "phase", is: "Quest" }, instructions: [DAMAGE_STAGE({ stagingEnemyThreat: true })] },

    // 22065 The Challengers. A:1: Forced: it advances when the players defeat a race stage, once that stage's own Forced effect (its racing test) is done (`raceStageDone`). A:2: two circuits win the game, The Wainriders' two lose it (the engine).
    { id: "22065:forced:1", cardCode: "22065", lines: ["22065:A:1"], timing: "forced", trigger: "raceStageDone", instructions: [{ verb: "AdvanceChallengers" }] },
    { id: "22065:constant:2", cardCode: "22065", lines: ["22065:A:2"], timing: "constant", instructions: [FLAG("circuitEnds")] },

    // 22066 Wainrider Champion (Immune to player card effects and Indestructible are keywords). A:1: X is 2 per player, its Threat and Defense. A:2: it cannot leave the staging area (copied). A:3: while The Challengers is at The Wainriders' stage it is considered engaged with each player: it
    // attacks each of them in the combat phase, adds no Threat to the staging area and each player may attack it (the reading in the scenario file).
    { id: "22066:constant:1", cardCode: "22066", lines: ["22066:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: { players: true, times: 2 }, until: "whileSourceInPlay", target: "self" }, { verb: "ModifyStat", stat: "defense", amount: { players: true, times: 2 }, until: "whileSourceInPlay", target: "self" }] },
    copyLine("22011:A:1", "22066:A:2"),
    {
      id: "22066:constant:3",
      cardCode: "22066",
      lines: ["22066:A:3"],
      timing: "constant",
      condition: SAME_STAGE,
      instructions: [
        { verb: "ModifyStat", stat: "engagedWithAll", amount: 1, until: "whileSourceInPlay", target: "self" },
        { verb: "ModifyStat", stat: "engagedWhileRacing", amount: 1, until: "whileSourceInPlay", target: "self" },
        { verb: "ModifyStat", stat: "noThreatContribution", amount: 1, until: "whileSourceInPlay", target: "self" },
        { verb: "ModifyStat", stat: "attackableByAny", amount: 1, until: "whileSourceInPlay", target: "self" },
      ],
    },

    // 22067 Aggressive Racer (Archery 1 is a keyword). A:2: it gains surge while The Challengers is ahead. A:3: after it attacks and destroys a character, 2 damage on The Wainriders' stage.
    { id: "22067:constant:1", cardCode: "22067", lines: ["22067:A:2"], timing: "constant", condition: AHEAD, instructions: [{ verb: "ModifyStat", stat: "gainsSurge", amount: 1, until: "whileSourceInPlay", target: "self" }] },
    { id: "22067:forced:1", cardCode: "22067", lines: ["22067:A:3"], timing: "forced", ...DESTROYS_A_CHARACTER, instructions: [DAMAGE_STAGE(2)] },

    // 22068 Chariot Driver. A:1: the first player chooses 3 damage on The Wainriders' stage or an attack by Chariot Driver against him. A:2: Shadow, if this attack destroys a character the attacker returns to the staging area (copied).
    {
      id: "22068:whenRevealed:1",
      cardCode: "22068",
      lines: ["22068:A:1"],
      timing: "whenRevealed",
      instructions: [{ verb: "Choose", who: "firstPlayer", options: [{ id: "damage", instructions: [DAMAGE_STAGE(3)] }, { id: "attack", instructions: [{ verb: "AttackFromStaging", target: "self", who: "firstPlayer" }] }] }],
    },
    copyLine("145053:A:3", "22068:A:2"),

    // 22069 Veteran Wainrider. A:1: while The Challengers is ahead it gets +2 Threat and cannot leave the staging area. A:2: Shadow: the attacker gets +2 Attack if The Challengers is ahead.
    { id: "22069:constant:1", cardCode: "22069", lines: ["22069:A:1"], timing: "constant", condition: AHEAD, instructions: [{ verb: "ModifyStat", stat: "threat", amount: 2, until: "whileSourceInPlay", target: "self" }, { verb: "ModifyStat", stat: "cannotLeaveStaging", amount: 1, until: "whileSourceInPlay", target: "self" }] },
    { id: "22069:shadow:1", cardCode: "22069", lines: ["22069:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 2, until: "endOfAttack", target: "attacker", when: AHEAD }] },

    // 22070 Narrow Pass. A:1: while it is the active location, damage that would be placed on Wainrider Champion is removed from The Wainriders' stage instead (a Response to the damage dealt, which it cancels; the damage is the players' attacks').
    {
      id: "22070:response:1",
      cardCode: "22070",
      lines: ["22070:A:1"],
      timing: "response",
      trigger: "damageDealt",
      subject: CHAMPION,
      condition: { kind: "sourceIn", zone: "activeLocation" },
      instructions: [{ verb: "RemoveWainridersDamage", amount: { dealt: true } }, { verb: "CancelDamage", all: true }],
    },

    // 22071 Crowded Track. A:1: +1 Threat for each character the first player controls (copied). A:2: after it becomes the active location, each player searches the encounter deck and discard pile for an enemy and adds it to the staging area, and the deck is shuffled.
    copyLine("51019:A:2", "22071:A:1"),
    { id: "22071:forced:1", cardCode: "22071", lines: ["22071:A:2"], timing: "forced", trigger: "becameActive", subject: "self", instructions: [EACH_PLAYER([{ verb: "SearchMove", type: "enemy", to: "staging" }]), { verb: "ShuffleEncounterDeck" }] },

    // 22072 Ravine Ledge. A:1: while it is in the staging area each racing test requires 1 more matching result. A:2: Travel: the first player makes a racing Attack test needing 1 TURN result; passing, each player draws 1 card, failing, each discards 1 random card (the test is not read with the stages completed).
    { id: "22072:constant:1", cardCode: "22072", lines: ["22072:A:1"], timing: "constant", condition: { kind: "sourceIn", zone: "staging" }, instructions: [{ verb: "ModifyStat", stat: "racingExtraResult", amount: 1, until: "whileSourceInPlay", target: "self" }] },
    {
      id: "22072:travel:1",
      cardCode: "22072",
      lines: ["22072:A:2"],
      timing: "travel",
      instructions: [{ verb: "RacingTest", stat: "attack", result: "turn", base: 1 }, EACH_PLAYER([{ verb: "Draw", amount: 1, when: PASSED }]), { verb: "DiscardRandomFromHand", who: "eachSeat", when: FAILED }],
    },

    // 22073 Wainrider Chariot (Surge is a keyword). A:2: attached to an enemy it counts as a Weapon attachment: the enemy gets +1 Attack, and the damage its attack deals beyond a character's remaining hit points goes on The Wainriders' stage. A:3: When Revealed: it attaches to a non-unique Easterling enemy without a Chariot.
    { id: "22073:constant:1", cardCode: "22073", lines: ["22073:A:2"], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Weapon" }] },
    { id: "22073:constant:2", cardCode: "22073", lines: ["22073:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "whileSourceInPlay", target: "host" }] },
    {
      id: "22073:forced:1",
      cardCode: "22073",
      lines: ["22073:A:2"],
      timing: "forced",
      trigger: "characterDestroyedByAttack",
      subject: { type: "character", control: "any" },
      condition: { kind: "matches", card: "other", pick: { type: "enemy", control: "any", isHost: true } },
      instructions: [DAMAGE_STAGE({ excessOf: "subject" })],
    },
    { id: "22073:whenRevealed:1", cardCode: "22073", lines: ["22073:A:3"], timing: "whenRevealed", instructions: [{ verb: "Pick", pick: CHARIOT_HOST, when: CAN_HOST }, { verb: "AttachSelfToPicked", when: CAN_HOST }] },

    // 220730 The Champion's Cunning. A:1: When Revealed: Wainrider Champion attacks each player it is engaged with (while The Challengers is at The Wainriders' stage it is engaged with each); with no attack made, damage equal to its Threat goes on The Wainriders' stage.
    // A:2: Shadow: the attacker gets +1 Attack; if the attack destroys a character, 2 damage on The Wainriders' stage.
    {
      id: "220730:whenRevealed:1",
      cardCode: "220730",
      lines: ["220730:A:1"],
      timing: "whenRevealed",
      instructions: [
        EACH_PLAYER([CHAMPION_PICKED, { verb: "AttackFromStaging", when: { kind: "all", conditions: [CHAMPION_ABLE, SAME_STAGE] } }]),
        CHAMPION_PICKED,
        { ...DAMAGE_STAGE({ stat: "threat", of: "picked" }), when: { kind: "not", condition: SAME_STAGE } },
      ],
    },
    {
      id: "220730:shadow:1",
      cardCode: "220730",
      lines: ["220730:A:2"],
      timing: "shadow",
      instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker" }, { verb: "AfterAttack", instructions: [{ ...DAMAGE_STAGE(2), when: DESTROYED_A_CHARACTER }] }],
    },

    // 22075 Wainrider Camp (stage 1). A:1 Setup: the circuit is built, the two objectives are placed at this stage, the first player adds Wainrider Champion to the staging area (the scenario's piles), each other player adds 1 different location, the encounter deck is shuffled.
    // B:1 (and 22076:B:1 to 22080:B:1): Race. +4 quest points per player; the stage does not advance by the quest. B:2 (and each stage's own test below): the racing test, its failure effect, then The Challengers advances.
    {
      id: "22075:setup:1",
      cardCode: "22075",
      lines: ["22075:A:1"],
      timing: "setup",
      instructions: [
        { verb: "BuildCircuit" },
        { verb: "PlaceCircuitObjectives", codes: ["22064", "22065"] },
        EACH_PLAYER([{ verb: "SearchMove", type: "location", to: "staging", different: true, deckOnly: true, when: NOT_FIRST_PLAYER }]),
        { verb: "ShuffleEncounterDeck" },
      ],
    },
    {
      id: "22075:constant:1",
      cardCode: "22075",
      lines: ["22075:B:1"],
      timing: "constant",
      instructions: [{ verb: "ModifyStat", stat: "questPoints", amount: { players: true, times: 4 }, until: "whileSourceInPlay", target: "self" }, { verb: "ModifyStat", stat: "race", amount: 1, until: "whileSourceInPlay", target: "self" }, { verb: "Restrict", what: "advance" }],
    },
    copyLine("22075:B:1", "22076:B:1"),
    copyLine("22075:B:1", "22077:B:1"),
    copyLine("22075:B:1", "22078:B:1"),
    copyLine("22075:B:1", "22079:B:1"),
    copyLine("22075:B:1", "22080:B:1"),
    // Stage 1: Defense, STRAIGHT; failed, each player discards 1 random card from his hand.
    STAGE_TEST("22075", { stat: "defense", result: "straight" }, [{ verb: "DiscardRandomFromHand", who: "eachSeat" }]),
    // Stage 2: Attack, STRAIGHT; failed, 1 damage to each character.
    STAGE_TEST("22076", { stat: "attack", result: "straight" }, [{ verb: "DamageEach", amount: 1, pick: { type: "character", control: "any" } }]),
    // Stage 3: Willpower, TURN; failed, each player discards an ally he controls.
    STAGE_TEST("22077", { stat: "willpower", result: "turn" }, [], [EACH_PLAYER([{ verb: "Pick", pick: OWN_ALLY, when: FAILED_WITH_ALLY }, { verb: "DiscardPicked", when: FAILED_WITH_ALLY }])]),
    // Stage 4: Defense, STRAIGHT; failed, the top card of the encounter deck is revealed (the top 2 with 3 or more players).
    STAGE_TEST("22078", { stat: "defense", result: "straight" }, [{ verb: "RevealEncounter" }], [{ verb: "RevealEncounter", when: { kind: "all", conditions: [FAILED, { kind: "less", left: 2, right: { players: true } }] } }]),
    // Stage 5: Willpower, STRAIGHT; failed, 2 damage per player on The Wainriders' stage.
    STAGE_TEST("22079", { stat: "willpower", result: "straight" }, [DAMAGE_STAGE({ players: true, times: 2 })]),
    // Stage 6: Attack, TURN; failed, the stage is not defeated and all progress here is discarded (the stage stays the current quest, The Challengers where it is).
    STAGE_TEST("22080", { stat: "attack", result: "turn" }, [{ verb: "UndefeatRaceStage" }], [], PASSED),
  ],
  { pool: [...THE_BATTLE_OF_THE_PELENNOR_FIELDS, ...THE_WIZARDS_QUEST, ...WRATH] },
);

export const AUTHORED_REPLACES: readonly string[] = [];
