import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

import { withCopies } from "../reprint.ts";

// Records for The Battle for the Beacon (Children of Eorl part 2, fan-made, no campaign card). Every line is read from the scan ledger (data/printed/oaths-of-the-rohirrim.json); the Archery, Surge and Doomed keywords are read from the printed keywords, the Setup piles from
// the scenario data. The beacon (the objective Erelas Beacon and the double-sided side quest) is the eorl family's (src/rules/families/eorl/beacon.ts). The readings of each line are in docs/scenarios/oaths-of-the-rohirrim/the-battle-for-the-beacon.md.
// Rules: mec108.time-x, rr.damage, rr.cancel, rr.forced, rr.shadow-effects, rr.engaged, rr.immune, hrd.current-quest (data/rules/entries.json).
const BEACON = "300059";
const SIDE_QUEST = "300070";
const STAGE_1 = "300088";
const STAGE_2 = "300089";
const STAGE_3 = "300090";
const HOST = "300060";

const EACH_PLAYER = (instructions: readonly Instruction[]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions: instructions as never });
const CAN_PICK = (pick: PickSpec): Extract<Condition, { kind: "canPick" }> => ({ kind: "canPick", pick });
const NO_PICK = (pick: PickSpec): Condition => ({ kind: "not", condition: CAN_PICK(pick) });
const PHASE = (is: "Combat" | "Encounter") => ({ kind: "phase", is }) as const;
const IN_STAGING = { kind: "sourceIn", zone: "staging" } as const;
const IN_PLAY_ZONE: Condition = { kind: "any", conditions: [IN_STAGING, { kind: "sourceIn", zone: "activeLocation" }] };
const SIDE_A = { kind: "faceUp", side: "A" } as const;
const SIDE_B = { kind: "faceUp", side: "B" } as const;
const PLAYERS_CONTROL = { kind: "flag", stat: "playersControlBeacon", holder: "table" } as const;
const DUNLENDINGS_CONTROL = { kind: "flag", stat: "dunlendingsControlBeacon", holder: "table" } as const;

// "X is equal to 2, plus 1 Per Player" (the side quest), "plus 3 Per Player" (the beacon's hit points).
const SIDE_QUEST_X = { players: true, plus: 2 } as const;

// "2 hit points, plus 3 Per Player" (300059:A:2): the modifier the table reads (a beacon dial) and the number the loss condition counts against; the loss reads the formula itself because the constants are synced after the settle loop that first reads it.
const BEACON_HIT_POINTS = { players: true, times: 3, plus: 2 } as const;

const BEACON_PICK: PickSpec = { type: "objective", control: "any", names: ["Erelas Beacon"] };
const STAGED_ENEMIES: PickSpec = { type: "enemy", control: "any", stagingOnly: true };
const HERO_YOU: PickSpec = { type: "hero", control: "you" };
const CHARACTER_YOU: PickSpec = { type: "character", control: "you" };
const READY_CHARACTER_YOU: PickSpec = { type: "character", control: "you", state: "ready" };
const ATTACHMENT_YOU: PickSpec = { type: "attachment", control: "you" };
const ENGAGED_ENEMY: PickSpec = { type: "enemy", control: "any", who: "firstPlayer" };
const DUNLAND_ENEMY: PickSpec = { type: "enemy", control: "any", trait: "Dunland" };

const DAMAGE_BEACON = (amount: number) => ({ verb: "DamageBeacon", amount }) as const;
const BEACON_OPTION = (amount = 1) => ({ id: "beacon", instructions: [DAMAGE_BEACON(amount)] });

// The Shadow lines "Either <cost> or deal 1 damage to Erelas Beacon": the defending player chooses (rr.shadow-effects); a first option the player cannot do in full is not offered.
const EITHER = (first: { id: string; requires?: Condition; instructions: Instruction[] }): Instruction => ({ verb: "Choose", who: "actor", options: [first as never, BEACON_OPTION()] as never });

// "Forced: At the end of the combat phase, ..." of a card that must be in the staging area.
const ENEMY_ENGAGES: Pick<Effect, "timing" | "trigger" | "subject"> = { timing: "forced", trigger: "engaged", subject: "self" };

// 300067:A:2: when the attack has ended the defending player discards the defending character, if it is still in play, or deals 1 damage to the beacon.
const AFTER_ATTACK_CHOICE: Instruction = { verb: "Choose", who: "actor", options: [{ id: "discard", requires: { kind: "matches", card: "other", inPlay: true }, instructions: [{ verb: "Discard", target: { kind: "other" } }] }, BEACON_OPTION()] };

// "Each player ... until an enemy is discarded and adds that enemy to the staging area" (300089:A:1, 300090:A:1).
const EACH_ADDS_AN_ENEMY: Instruction = EACH_PLAYER([
  { verb: "DiscardUntil", type: "enemy", reshuffle: true },
  { verb: "MoveEncounterCard", card: "picked", to: "staging", when: { kind: "matches", card: "picked", pick: { type: "enemy", control: "any" }, inPlay: false } },
]);

// 300064:A:1 hears each canceled encounter card effect: When Revealed, Shadow and Forced (one record for each trigger).
const ROCKY_SLOPE_DAMAGE: Effect[] = (["whenRevealedCanceled", "shadowCanceled", "forcedCanceled"] as const).map((trigger, at): Effect => ({ id: `300064:triggered:${at + 1}`, cardCode: "300064", lines: ["300064:A:1"], timing: "triggered", trigger, condition: IN_PLAY_ZONE, instructions: [DAMAGE_BEACON(1)] }));

const REGULAR: readonly Effect[] = [
  // 300033 Dunland Chieftain. After it engages you, a random card of your hand is discarded, then each other copy of it (by title) in your hand or under your control.
  { id: "300033:forced:1", cardCode: "300033", lines: ["300033:A:1"], ...ENEMY_ENGAGES, instructions: [{ verb: "DiscardRandomFromHand", remember: true }, { verb: "DiscardHeldCopies", when: { kind: "thenResolves" } }] },

  // 300034 Wild Ravager. At the beginning of the encounter phase it engages a random player (no engagement check). Shadow: the attacker cannot take damage until the end of the round (the line of Mugash's Rage, 902909:A:2).
  { id: "300034:forced:1", cardCode: "300034", lines: ["300034:A:1"], timing: "forced", trigger: "beginningOfPhase", condition: PHASE("Encounter"), instructions: [{ verb: "EngageRandomPlayer" }] },
  { id: "300034:shadow:1", cardCode: "300034", lines: ["300034:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "endOfRound", target: "attacker" }] },

  // 300035 Dunlending Berserker. After it engages you, 1 damage to a hero you control and 1 to a non-unique enemy engaged with you (itself if it is the only one).
  {
    id: "300035:forced:1",
    cardCode: "300035",
    lines: ["300035:A:1"],
    ...ENEMY_ENGAGES,
    instructions: [
      { verb: "Pick", pick: HERO_YOU },
      { verb: "DamageCard", amount: 1, target: "picked" },
      { verb: "Pick", pick: { type: "enemy", control: "any", engaged: "you", nonUnique: true } },
      { verb: "DamageCard", amount: 1, target: "picked" },
    ],
  },

  // 300036 Hillman Scout (Archery 2 is its printed keyword). After it engages you, the ready ally you control with the highest printed cost is exhausted. Shadow: exhaust a character you control with 3 or more Attack.
  { id: "300036:forced:1", cardCode: "300036", lines: ["300036:A:2"], ...ENEMY_ENGAGES, instructions: [{ verb: "Pick", pick: { type: "ally", control: "you", state: "ready", highestCost: true } }, { verb: "Exhaust", target: { kind: "picked" } }] },
  { id: "300036:shadow:1", cardCode: "300036", lines: ["300036:A:3"], timing: "shadow", instructions: [{ verb: "Pick", pick: { type: "character", control: "you", minAttack: 3 } }, { verb: "Exhaust", target: { kind: "picked" } }] },

  // 300037 Surprise Attack (Surge is its printed keyword). The next enemy engaged this round cannot take damage until the end of the round and returns to the staging area after it attacks.
  { id: "300037:whenRevealed:1", cardCode: "300037", lines: ["300037:A:2"], timing: "whenRevealed", instructions: [{ verb: "MarkNextEngaged" }] },

  // 300038 A History of Strife (Surge). Each Dunland enemy gains: "Forced: After this enemy engages you, discard a resource from a hero you control." The side quest stays in the staging area, so the Forced effect is heard for every Dunland enemy in play.
  {
    id: "300038:forced:1",
    cardCode: "300038",
    lines: ["300038:A:2"],
    timing: "forced",
    trigger: "engaged",
    subject: DUNLAND_ENEMY,
    instructions: [{ verb: "Pick", pick: { ...HERO_YOU, hasResources: true } }, { verb: "DiscardResources", amount: 1, target: "picked" }],
  },

  // 300039 Recreant Rider. Whenever it enters the staging area it makes an immediate attack against the first player from the staging area. Shadow: returns to the staging area after the attack (the template).
  { id: "300039:forced:1", cardCode: "300039", lines: ["300039:A:1"], timing: "forced", trigger: "addedToStaging", subject: "self", instructions: [{ verb: "AttackFromStaging", target: "self", who: "firstPlayer" }] },

  // 300040 Deadly Defector. At the end of the combat phase, in the staging area, it attacks the last player. Shadow: read when the shadow resolves, an attacker in the staging area makes an additional attack against you after this one.
  {
    id: "300040:forced:1",
    cardCode: "300040",
    lines: ["300040:A:1"],
    timing: "forced",
    trigger: "endOfPhase",
    condition: { kind: "all", conditions: [PHASE("Combat"), IN_STAGING] },
    instructions: [EACH_PLAYER([{ verb: "AttackFromStaging", target: "self", when: { kind: "lastPlayer" } }])],
  },
  {
    id: "300040:shadow:1",
    cardCode: "300040",
    lines: ["300040:A:2"],
    timing: "shadow",
    instructions: [{ verb: "AfterAttack", when: { kind: "matches", card: "attacker", pick: { type: "enemy", control: "any", stagingOnly: true } }, instructions: [{ verb: "ImmediateAttack" }] }],
  },

  // 300059 Erelas Beacon. A:1: at the end of the combat phase it takes 1 damage for each enemy in the staging area. A:2: it has 2 hit points plus 3 for each player and is never destroyed; the players lose once its damage reaches them, after the Responses
  // to that damage have been offered (a constant, read once nothing is resolving: families/eorl/beacon-held.ts).
  { id: "300059:forced:1", cardCode: BEACON, lines: ["300059:A:1"], timing: "forced", trigger: "endOfPhase", condition: PHASE("Combat"), instructions: [{ verb: "DamageBeacon", amount: { count: STAGED_ENEMIES } }] },
  { id: "300059:constant:1", cardCode: BEACON, lines: ["300059:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "hitPoints", amount: BEACON_HIT_POINTS, until: "whileSourceInPlay", target: "self" }, { verb: "ModifyStat", stat: "beaconObjective", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  {
    id: "300059:constant:2",
    cardCode: BEACON,
    lines: ["300059:A:2"],
    timing: "constant",
    condition: { kind: "not", condition: { kind: "less", left: { stat: "damage", of: "self" }, right: BEACON_HIT_POINTS } },
    instructions: [{ verb: "LoseGame", reason: "Erelas Beacon has no hit points remaining" }],
  },

  // 300060 Host of Rohan (Sentinel is its printed keyword). Action: the players as a group spend 2 resources to ready it, once a phase.
  {
    id: "300060:action:1",
    cardCode: HOST,
    lines: ["300060:A:2"],
    timing: "action",
    anyPlayer: true,
    limit: "oncePerPhase",
    condition: { kind: "all", conditions: [{ kind: "resources", min: 2, group: true }, { kind: "exhausted", code: HOST, is: true }] },
    instructions: [{ verb: "SpendResources", amount: 2, group: true }, { verb: "Ready" }],
  },

  // 300061 Enraged Dunlending. After it engages you, 1 damage to the beacon. Shadow: the damage the attack deals to the defending character is dealt to the beacon instead (a defended attack only: an undefended one has no defending character).
  { id: "300061:forced:1", cardCode: "300061", lines: ["300061:A:1"], ...ENEMY_ENGAGES, instructions: [DAMAGE_BEACON(1)] },
  {
    id: "300061:shadow:1",
    cardCode: "300061",
    lines: ["300061:A:2"],
    timing: "shadow",
    instructions: [
      { verb: "Pick", pick: BEACON_PICK, when: { kind: "undefended", is: false } },
      { verb: "SendAttackDamageToPicked", when: { kind: "all", conditions: [{ kind: "undefended", is: false }, CAN_PICK(BEACON_PICK)] } },
    ],
  },

  // 300062 Bald Hill. While the players control the beacon it gets +3 Threat. Travel: with the players in control, 2 damage to the beacon (the players travel there either way).
  { id: "300062:constant:1", cardCode: "300062", lines: ["300062:A:1"], timing: "constant", condition: PLAYERS_CONTROL, instructions: [{ verb: "ModifyStat", stat: "threat", amount: 3, until: "whileSourceInPlay", target: "self" }] },
  { id: "300062:travel:1", cardCode: "300062", lines: ["300062:A:2"], timing: "travel", instructions: [{ verb: "DamageBeacon", amount: 2, when: PLAYERS_CONTROL }] },

  // 300063 Wooden Barricade. While in the staging area, at the end of the combat phase: 1 damage to the beacon and 1 progress on itself. Shadow: either discard 2 attachments you control or 1 damage to the beacon.
  {
    id: "300063:forced:1",
    cardCode: "300063",
    lines: ["300063:A:1"],
    timing: "forced",
    trigger: "endOfPhase",
    condition: { kind: "all", conditions: [PHASE("Combat"), IN_STAGING] },
    instructions: [DAMAGE_BEACON(1), { verb: "PlaceProgressOn", amount: 1, target: "self" }],
  },
  {
    id: "300063:shadow:1",
    cardCode: "300063",
    lines: ["300063:A:2"],
    timing: "shadow",
    instructions: [
      EITHER({
        id: "discard",
        requires: { kind: "count", pick: ATTACHMENT_YOU, min: 2 },
        instructions: [{ verb: "Pick", pick: ATTACHMENT_YOU }, { verb: "DiscardPicked" }, { verb: "Pick", pick: ATTACHMENT_YOU }, { verb: "DiscardPicked" }],
      }),
    ],
  },

  // 300064 Rocky Slope. A:1: each canceled encounter card effect (When Revealed, Shadow or Forced) deals 1 damage to the beacon, while it is in play. Travel: the first player discards all event cards from hand. Shadow: either discard all resources from each hero you control or 1 damage to the beacon.
  ...ROCKY_SLOPE_DAMAGE,
  {
    id: "300064:travel:1",
    cardCode: "300064",
    lines: ["300064:A:2"],
    timing: "travel",
    instructions: [{ verb: "ActAs", who: "firstPlayer" }, { verb: "Each", pick: { type: "card", cardType: "event", control: "you", from: "hand" }, instructions: [{ verb: "DiscardPicked" }] }],
  },
  {
    id: "300064:shadow:1",
    cardCode: "300064",
    lines: ["300064:A:3"],
    timing: "shadow",
    instructions: [
      EITHER({
        id: "discard",
        requires: { kind: "count", pick: { ...HERO_YOU, hasResources: true }, min: 1 },
        instructions: [{ verb: "Each", pick: { ...HERO_YOU, hasResources: true }, instructions: [{ verb: "DiscardResources", all: true, target: "picked" }] }],
      }),
    ],
  },

  // 300065 Surrounding Grassland (Archery 1). After it leaves play as an explored location, with no copy of it in the staging area, it returns from the discard pile to the staging area.
  {
    id: "300065:forced:1",
    cardCode: "300065",
    lines: ["300065:A:2"],
    timing: "forced",
    trigger: "leftPlay",
    subject: "self",
    condition: { kind: "all", conditions: [{ kind: "subjectExplored" }, { kind: "count", pick: { type: "location", control: "any", names: ["Surrounding Grassland"], stagingOnly: true }, max: 0 }] },
    instructions: [{ verb: "MoveEncounterCard", card: "self", to: "staging", when: { kind: "matches", card: "self", pick: { type: "location", control: "any" }, inPlay: false } }],
  },

  // 300066 Narrow Stair. A:1: each player declares at most 1 attacker (1 attack) a phase: the table flag, the count on the seat when an attacker is declared, and the enemies take at most 1 attacker at a time (families/eorl/limits.ts). A:2: while it is the active location each player defends at most
  // 1 attack a phase, the others are undefended. Shadow: either the attacker gets +3 Attack or 1 damage to the beacon.
  { id: "300066:constant:1", cardCode: "300066", lines: ["300066:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "oneAttackPerPhase", amount: 1, until: "whileSourceInPlay", target: "table" }] },
  { id: "300066:constant:2", cardCode: "300066", lines: ["300066:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "singleAttacker", amount: 1, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", staging: true } }] },
  {
    id: "300066:forced:1",
    cardCode: "300066",
    lines: ["300066:A:1"],
    timing: "forced",
    trigger: "declaredAttacker",
    subject: { type: "character", control: "any" },
    instructions: [{ verb: "ModifyStat", stat: "attackerDeclaredThisPhase", amount: 1, until: "endOfPhase", target: "actorSeat" }],
  },
  { id: "300066:constant:3", cardCode: "300066", lines: ["300066:A:2"], timing: "constant", condition: { kind: "sourceIn", zone: "activeLocation" }, instructions: [{ verb: "ModifyStat", stat: "oneDefensePerPhase", amount: 1, until: "whileSourceInPlay", target: "table" }] },
  {
    id: "300066:forced:2",
    cardCode: "300066",
    lines: ["300066:A:2"],
    timing: "forced",
    trigger: "declaredDefender",
    subject: { type: "character", control: "any" },
    condition: { kind: "sourceIn", zone: "activeLocation" },
    instructions: [{ verb: "ModifyStat", stat: "defenseDeclaredThisPhase", amount: 1, until: "endOfPhase", target: "actorSeat" }],
  },
  { id: "300066:shadow:1", cardCode: "300066", lines: ["300066:A:3"], timing: "shadow", instructions: [{ verb: "Choose", who: "actor", options: [{ id: "attack", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 3, until: "endOfAttack", target: "attacker" }] }, BEACON_OPTION()] }] },

  // 300067 From All Sides. When Revealed: each player chooses to deal 1 damage to 4 different characters he controls (exactly 4) or 1 damage to the beacon. Shadow: after the attack, either discard the defending character or 1 damage to the beacon.
  {
    id: "300067:whenRevealed:1",
    cardCode: "300067",
    lines: ["300067:A:1"],
    timing: "whenRevealed",
    instructions: [
      EACH_PLAYER([
        {
          verb: "Choose",
          who: "actor",
          options: [
            {
              id: "characters",
              requires: { kind: "count", pick: CHARACTER_YOU, min: 4 },
              instructions: [1, 2, 3, 4].flatMap(() => [{ verb: "Pick", pick: { ...CHARACTER_YOU, different: true } } as const, { verb: "DamageCard", amount: 1, target: "picked" } as const]),
            },
            BEACON_OPTION(),
          ],
        },
      ]),
    ],
  },
  {
    id: "300067:shadow:1",
    cardCode: "300067",
    lines: ["300067:A:2"],
    timing: "shadow",
    instructions: [
      // The choice is made when the attack has ended: "discard" is offered only while the defending character is still in play then. An undefended attack has no defending character, so the damage is dealt.
      {
        verb: "AfterAttack",
        when: { kind: "undefended", is: false },
        instructions: [AFTER_ATTACK_CHOICE],
      },
      { verb: "AfterAttack", when: { kind: "undefended", is: true }, instructions: [DAMAGE_BEACON(1)] },
    ],
  },

  // 300068 Another Wave (Surge, Doomed 1). When Revealed: with the players in control, the first player chooses 2 damage to the beacon or revealing an encounter card. Shadow: either the attacker makes an additional attack against you after this one or 1 damage to the beacon.
  {
    id: "300068:whenRevealed:1",
    cardCode: "300068",
    lines: ["300068:A:2"],
    timing: "whenRevealed",
    instructions: [{ verb: "Choose", who: "firstPlayer", options: [{ ...BEACON_OPTION(2), requires: PLAYERS_CONTROL }, { id: "reveal", requires: PLAYERS_CONTROL, instructions: [{ verb: "RevealEncounter", who: "firstPlayer" }] }] }],
  },
  { id: "300068:shadow:1", cardCode: "300068", lines: ["300068:A:3"], timing: "shadow", instructions: [EITHER({ id: "attack", instructions: [{ verb: "AfterAttack", instructions: [{ verb: "ImmediateAttack" }] }] })] },

  // 300069 Assault Upon Erelas. When Revealed: the first player returns an enemy engaged with a player to the staging area; if none was returned, the first player chooses 1 damage to the beacon or surge for this card. Shadow: either raise your threat by 4 or 1 damage to the beacon.
  {
    id: "300069:whenRevealed:1",
    cardCode: "300069",
    lines: ["300069:A:1"],
    timing: "whenRevealed",
    instructions: [
      {
        verb: "Choose",
        who: "firstPlayer",
        options: [
          { id: "return", requires: CAN_PICK(ENGAGED_ENEMY), instructions: [{ verb: "Pick", pick: ENGAGED_ENEMY }, { verb: "ReturnToStaging", target: { kind: "picked" } }] },
          { ...BEACON_OPTION(), requires: NO_PICK(ENGAGED_ENEMY) },
          { id: "surge", requires: NO_PICK(ENGAGED_ENEMY), instructions: [{ verb: "GainSurge" }] },
        ],
      },
    ],
  },
  { id: "300069:shadow:1", cardCode: "300069", lines: ["300069:A:2"], timing: "shadow", instructions: [EITHER({ id: "threat", instructions: [{ verb: "RaiseThreat", amount: 4, who: "actor" }] })] },

  // 300070 Reclaim the Beacon / Defend the Beacon (the double-sided side quest, no quest points). A:1: the Dunlendings control the beacon; enemies in the staging area cannot be optionally engaged or take damage. B:1: the players control it; shadow cards are immune to player card effects.
  // A:2, B:2: it holds at most X progress (X = 2 plus 1 for each player; progressCeiling), and Reclaim the Beacon flips, keeping its progress, once it has X: a state, so the family's settle step flips it (families/eorl/beacon.ts flipFullReclaim) whether progress was placed or a seat leaving lowered X. B:3: Response to damage dealt to the beacon: remove any amount of progress, up to the damage, to cancel as much of it; then at 0 progress it flips.
  {
    id: "300070:constant:1",
    cardCode: SIDE_QUEST,
    lines: ["300070:A:1"],
    timing: "constant",
    condition: SIDE_A,
    instructions: [
      { verb: "ModifyStat", stat: "dunlendingsControlBeacon", amount: 1, until: "whileSourceInPlay", target: "table" },
      { verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "whileSourceInPlay", holders: STAGED_ENEMIES },
      { verb: "ModifyStat", stat: "cannotBeOptionallyEngaged", amount: 1, until: "whileSourceInPlay", holders: STAGED_ENEMIES },
    ],
  },
  { id: "300070:constant:2", cardCode: SIDE_QUEST, lines: ["300070:B:1"], timing: "constant", condition: SIDE_B, instructions: [{ verb: "ModifyStat", stat: "playersControlBeacon", amount: 1, until: "whileSourceInPlay", target: "table" }, { verb: "ModifyStat", stat: "shadowCardsImmune", amount: 1, until: "whileSourceInPlay", target: "table" }] },
  { id: "300070:constant:3", cardCode: SIDE_QUEST, lines: ["300070:A:2", "300070:B:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "progressCeiling", amount: SIDE_QUEST_X, until: "whileSourceInPlay", target: "self" }] },
  {
    id: "300070:response:1",
    cardCode: SIDE_QUEST,
    lines: ["300070:B:3"],
    timing: "response",
    trigger: "damaged",
    subject: BEACON_PICK,
    condition: { kind: "all", conditions: [SIDE_B, { kind: "less", left: 0, right: { stat: "progress", of: "self" } }] },
    instructions: [
      { verb: "ChooseAmount", upTo: [{ stat: "progress", of: "self" }, { dealt: true }] },
      { verb: "RemoveProgressFrom", amount: { x: true }, target: "self" },
      { verb: "CancelDamage", amount: { x: true } },
      { verb: "FlipCard", when: { kind: "less", left: { stat: "progress", of: "self" }, right: 1 } },
    ],
  },

  // 300088 Battle for the Hill, stage 1. Setup: the piles place Host of Rohan (aside), the beacon, the Enraged Dunlendings, the side quest and the Grassland; the encounter deck is shuffled. B:1: after progress is placed on this stage each player chooses to exhaust a character he controls or deal 1 damage to
  // the beacon (once for each placement). B:2: it cannot be defeated while the Dunlendings control the beacon; progress above its quest points stays.
  { id: "300088:setup:1", cardCode: STAGE_1, lines: ["300088:A:1"], timing: "setup", instructions: [{ verb: "ShuffleEncounterDeck" }] },
  {
    id: "300088:forced:1",
    cardCode: STAGE_1,
    lines: ["300088:B:1"],
    timing: "forced",
    trigger: "progressPlaced",
    subject: "self",
    instructions: [
      EACH_PLAYER([
        {
          verb: "Choose",
          who: "actor",
          options: [{ id: "exhaust", requires: CAN_PICK(READY_CHARACTER_YOU), instructions: [{ verb: "Pick", pick: READY_CHARACTER_YOU }, { verb: "Exhaust", target: { kind: "picked" } }] }, BEACON_OPTION()],
        },
      ]),
    ],
  },
  { id: "300088:constant:1", cardCode: STAGE_1, lines: ["300088:B:2"], timing: "constant", condition: DUNLENDINGS_CONTROL, instructions: [{ verb: "Restrict", what: "advance" }] },

  // 300089 Hold the Hilltop, stage 2. A:1: progress goes on Defend the Beacon up to X, the encounter discard pile is shuffled into the deck, and each player in turn adds the first enemy he discards to the staging area. B:1: Time 3. B:2: at the end of the round 1 damage to the beacon (2
  // with 3 or more players), then with no time counter left it advances to stage 3A. B:3: after Defend the Beacon is chosen as the current quest an encounter card is revealed. B:4: with the Dunlendings in control the players lose.
  { id: "300089:whenRevealed:1", cardCode: STAGE_2, lines: ["300089:A:1"], timing: "whenRevealed", instructions: [{ verb: "BeaconQuest", action: "placeProgress", amount: SIDE_QUEST_X }, { verb: "ShuffleEncounterDiscard" }, EACH_ADDS_AN_ENEMY] },
  { id: "300089:constant:1", cardCode: STAGE_2, lines: ["300089:B:1"], timing: "constant", instructions: [{ verb: "Time", amount: 3 }] },
  {
    id: "300089:forced:1",
    cardCode: STAGE_2,
    lines: ["300089:B:2"],
    timing: "forced",
    trigger: "endOfRound",
    instructions: [
      { verb: "DamageBeacon", amount: 1, when: { kind: "not", condition: { kind: "less", left: 2, right: { players: true } } } },
      { verb: "DamageBeacon", amount: 2, when: { kind: "less", left: 2, right: { players: true } } },
      { verb: "AdvanceStage", when: { kind: "less", left: { stat: "resources", of: "self" }, right: 1 } },
    ],
  },
  // The subject names the side quest by its front title "Reclaim the Beacon" (what the data prints on it), so choosing another side quest (A History of Strife, 300038) as the current quest reveals nothing.
  { id: "300089:forced:2", cardCode: STAGE_2, lines: ["300089:B:3"], timing: "forced", trigger: "becameCurrentQuest", subject: { type: "card", control: "any", sideQuest: true, names: ["Reclaim the Beacon"] }, condition: PLAYERS_CONTROL, instructions: [{ verb: "RevealEncounter", who: "firstPlayer" }] },
  { id: "300089:constant:2", cardCode: STAGE_2, lines: ["300089:B:4"], timing: "constant", condition: DUNLENDINGS_CONTROL, instructions: [{ verb: "LoseGame", reason: "The Dunlendings control the beacon" }] },

  // 300090 The Last Push, stage 3. A:1: Defend the Beacon loses its progress and flips to Reclaim the Beacon, Host of Rohan enters play under the first player, the discard pile is shuffled in and each player adds an enemy to the staging area.
  // B:1: +2 total Threat in the staging area for each damage on the beacon. B:2: at the beginning of the combat phase each engaged enemy makes an immediate attack. B:3: after a character leaves play, 1 damage to the beacon. B:4: at the end of the round the players lose if the Dunlendings control the beacon, win if they control it.
  {
    id: "300090:whenRevealed:1",
    cardCode: STAGE_3,
    lines: ["300090:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "BeaconQuest", action: "flip" }, { verb: "PutSetAsideInPlay", name: "Host of Rohan", to: "firstPlayer" }, { verb: "ShuffleEncounterDiscard" }, EACH_ADDS_AN_ENEMY],
  },
  { id: "300090:constant:1", cardCode: STAGE_3, lines: ["300090:B:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "moreStagingThreat", amount: { stat: "damage", ofNamed: "Erelas Beacon", times: 2 }, until: "whileSourceInPlay", target: "table" }] },
  { id: "300090:forced:1", cardCode: STAGE_3, lines: ["300090:B:2"], timing: "forced", trigger: "beginningOfPhase", condition: PHASE("Combat"), instructions: [{ verb: "ImmediateAttackEach", notStaging: true }] },
  { id: "300090:forced:2", cardCode: STAGE_3, lines: ["300090:B:3"], timing: "forced", trigger: "leftPlay", subject: { type: "character", control: "any" }, instructions: [DAMAGE_BEACON(1)] },
  {
    id: "300090:forced:3",
    cardCode: STAGE_3,
    lines: ["300090:B:4"],
    timing: "forced",
    trigger: "endOfRound",
    instructions: [{ verb: "LoseGame", reason: "The Dunlendings control the beacon", when: DUNLENDINGS_CONTROL }, { verb: "WinGame", when: PLAYERS_CONTROL }],
  },
];

export const AUTHORED_EFFECTS: readonly Effect[] = withCopies(REGULAR);

export const AUTHORED_REPLACES: readonly string[] = [];
