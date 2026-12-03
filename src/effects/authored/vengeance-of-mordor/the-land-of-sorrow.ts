import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

// Records for The Land of Sorrow (Vengeance of Mordor part 8, no campaign card): the three Wardens, the three Camps, the three Captives, the encounter cards of the set and the two quest stages. Every line is read from the scan ledger (data/printed/vengeance-of-mordor.json); a line a
// template already writes (pnpm data build) or another card prints word for word needs no record here. The scenario's readings are in docs/scenarios/vengeance-of-mordor/the-land-of-sorrow.md; the vocabulary it adds (the Camps' Captives and Wardens) is in src/catalog/families/mordor.ts.
// Rules: rr.guarded, rr.objective-cards, rr.in-play-and-out-of-play, rr.immune, rr.engaged, rr.forced, rr.response, rr.limits, rr.travel, rr.cost, rr.staging, rr.surge, rr.damage, rr.defending-player, rr.attachment-cards, rr.victory, rr.quest-advancement, rr.explored,
// hrd.archery, faq.immune-expanded, faq.additional-attacks, faq.victory-display (data/rules/entries.json).
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
const CAMP_ANY: PickSpec = { type: "location", control: "any", trait: "Camp" };
const CAMPS_IN_STAGING: PickSpec = { type: "location", control: "any", trait: "Camp", stagingOnly: true };
const CAMPS_IN_VICTORY: PickSpec = { type: "location", control: "any", trait: "Camp", from: "victory" };
const CAPTIVES: PickSpec = { type: "ally", control: "any", trait: "Captive" };
const A_WARDEN: Condition = { kind: "enemyInPlay", trait: "Warden", is: true };
const MY_DAMAGED: PickSpec = { type: "character", control: "you", damaged: true };
const MY_CHARACTER: PickSpec = { type: "character", control: "you" };
const WARDEN_TRAIT: PickSpec = { type: "enemy", control: "any", trait: "Warden" };
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const CARRIED_WEAPON = (code: string, line: string): Effect => ({ id: `${code}:constant:1`, cardCode: code, lines: [line], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Weapon" }] });

// 22118 to 22120, the Wardens (Immune to player card effects is a keyword): only the engaged player can declare attackers or defenders against one, as for Khamûl (21066:A:3); a Warden in the staging area has no engaged player, so no one can.
const ONLY_ENGAGED = (code: string): Effect => ({
  id: `${code}:constant:2`,
  cardCode: code,
  lines: [`${code}:A:2`],
  timing: "constant",
  instructions: [{ verb: "ModifyStat", stat: "attackOnlyByEngaged", amount: 1, until: "whileSourceInPlay", target: "self" }, { verb: "ModifyStat", stat: "defendOnlyByEngaged", amount: 1, until: "whileSourceInPlay", target: "self" }],
});

// 22121 to 22123, the Camps: after one becomes the active location the enemy under it enters play; when it is explored the first player gains control of the Captive it guarded. The explored Camp is already in the victory display when this Forced effect resolves, so the Captive is found through its `campCaptive` modifier (set at Setup), not through the guard attachment; it is gained before the leftover progress goes to the quest.
const FREES_CAPTIVE = (code: string): Effect => ({ id: `${code}:forced:2`, cardCode: code, lines: [`${code}:A:2`], timing: "forced", trigger: "activeExplored", subject: "self", instructions: [{ verb: "FreeCampCaptive" }] });

export const AUTHORED_EFFECTS: readonly Effect[] = [
  ONLY_ENGAGED("22118"),
  // 22118:A:3 Ulwarth: no ally can be declared as an attacker or a defender against him (as Uglúk, 143023:A:2).
  { id: "22118:constant:3", cardCode: "22118", lines: ["22118:A:3"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "alliesCannotAttack", amount: 1, until: "whileSourceInPlay", target: "self" }, { verb: "Restrict", what: "defend", allies: true }] },

  // 22119 Lorgan: one Forced after he attacks, each player raises threat by 2 when this attack destroyed a character, by 1 otherwise (Thaurdir, 09074:B:1, reads the attack the same way).
  ONLY_ENGAGED("22119"),
  { id: "22119:forced:1", cardCode: "22119", lines: ["22119:A:3"], timing: "forced", trigger: "attackResolved", subject: "self", condition: { kind: "attackDestroyed" }, instructions: [{ verb: "RaiseThreat", amount: 2, who: "eachSeat" }] },
  { id: "22119:forced:2", cardCode: "22119", lines: ["22119:A:3"], timing: "forced", trigger: "attackResolved", subject: "self", condition: { kind: "not", condition: { kind: "attackDestroyed" } }, instructions: [{ verb: "RaiseThreat", amount: 1, who: "eachSeat" }] },

  // 22120 Borlach: after his attack destroys a character, the excess damage is assigned among the characters the defending player controls, one point at a time.
  ONLY_ENGAGED("22120"),
  {
    id: "22120:forced:1",
    cardCode: "22120",
    lines: ["22120:A:3"],
    timing: "forced",
    trigger: "characterDestroyedByAttack",
    subject: { type: "character", control: "any" },
    eventSeat: "you",
    condition: { kind: "matches", card: "other", pick: { ...WARDEN_TRAIT, isSource: true } },
    instructions: [{ verb: "AssignDamage", amount: { excessOf: "subject" }, pick: MY_CHARACTER }],
  },

  // 22121 The Barracks: the enemy under it enters the staging area and cannot take damage this round.
  { id: "22121:forced:1", cardCode: "22121", lines: ["22121:A:1"], timing: "forced", trigger: "becameActive", subject: "self", instructions: [{ verb: "ReleaseWarden", to: "staging" }, { verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "endOfRound", target: "picked" }] },
  FREES_CAPTIVE("22121"),
  // 22122 Slave Quarters: the enemy under it engages the first player and makes an immediate attack.
  { id: "22122:forced:1", cardCode: "22122", lines: ["22122:A:1"], timing: "forced", trigger: "becameActive", subject: "self", instructions: [{ verb: "ReleaseWarden", to: "engaged" }, { verb: "ImmediateAttackBy", target: "picked" }] },
  FREES_CAPTIVE("22122"),
  // 22123 The Storehouse: the enemy under it enters the staging area with +3 Attack and -30 engagement cost until the end of the round.
  {
    id: "22123:forced:1",
    cardCode: "22123",
    lines: ["22123:A:1"],
    timing: "forced",
    trigger: "becameActive",
    subject: "self",
    instructions: [{ verb: "ReleaseWarden", to: "staging" }, { verb: "ModifyStat", stat: "attack", amount: 3, until: "endOfRound", target: "picked" }, { verb: "ModifyStat", stat: "engagementCost", amount: -30, until: "endOfRound", target: "picked" }],
  },
  FREES_CAPTIVE("22123"),

  // 22124 Edrahil (Immune is a keyword): Response after he quests successfully, his controller chooses a player to draw 1 card. 22124:triggered:1 is the loss when he leaves play.
  { id: "22124:response:1", cardCode: "22124", lines: ["22124:A:2"], timing: "response", trigger: "questedSuccessfully", subject: "self", instructions: [{ verb: "Pick", pick: { type: "player", control: "any" } }, { verb: "Draw", amount: 1, who: "picked" }] },
  // 22125 Arador: Response after he is declared a defender, ready him; once per round.
  { id: "22125:response:1", cardCode: "22125", lines: ["22125:A:2"], timing: "response", trigger: "declaredDefender", subject: "self", limit: "oncePerRound", instructions: [{ verb: "Ready" }] },
  // 22126 Farin: Response after he is declared an attacker, 1 damage to an enemy engaged with a player.
  { id: "22126:response:1", cardCode: "22126", lines: ["22126:A:2"], timing: "response", trigger: "declaredAttacker", subject: "self", instructions: [{ verb: "Pick", pick: { type: "enemy", control: "any" } }, { verb: "DamageCard", amount: 1, target: "picked" }] },

  // 22127 Easterling Guard (Archery 2 is a keyword): When Revealed, the first player assigns X damage among the characters in play, X the archery total of the cards in play; the Guard is not in play yet, so its own Archery is not counted. Shadow: the defender cannot ready this round.
  { id: "22127:whenRevealed:1", cardCode: "22127", lines: ["22127:A:2"], timing: "whenRevealed", instructions: [{ verb: "AssignDamage", amount: { archeryTotal: "exceptSource" }, pick: { type: "character", control: "any", who: "firstPlayer" } }] },
  { id: "22127:shadow:1", cardCode: "22127", lines: ["22127:A:3"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "cannotReady", amount: 1, until: "endOfRound", target: "defender" }] },

  // 22128 Nurn Slaver: gains surge while the Camps in the staging area are fewer than the players. Shadow: +1 Attack for each Camp in the victory display.
  { id: "22128:constant:1", cardCode: "22128", lines: ["22128:A:1"], timing: "constant", condition: { kind: "less", left: { count: CAMPS_IN_STAGING }, right: { players: true } }, instructions: [{ verb: "ModifyStat", stat: "gainsSurge", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  { id: "22128:shadow:1", cardCode: "22128", lines: ["22128:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: { count: CAMPS_IN_VICTORY }, until: "endOfAttack", target: "attacker" }] },

  // 22129 Working Fields: no character is healed while it is in the staging area. Travel: each player deals 1 damage to a character he controls.
  { id: "22129:constant:1", cardCode: "22129", lines: ["22129:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "cannotBeHealed", amount: 1, until: "whileSourceInPlay", holders: { type: "character", control: "any" } }] },
  { id: "22129:travel:1", cardCode: "22129", lines: ["22129:A:2"], timing: "travel", instructions: [EACH_PLAYER([{ verb: "Pick", pick: MY_CHARACTER }, { verb: "DamageCard", amount: 1, target: "picked" }])] },

  // 22130 Watch Tower: its Threat is X, 1 more than the Captives the players control, and in the staging area it gains Archery X. Travel: the first player reveals the top card of the encounter deck.
  { id: "22130:constant:1", cardCode: "22130", lines: ["22130:A:1", "22130:A:2"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "archery", amount: { count: CAPTIVES, plus: 1 }, until: "whileSourceInPlay", target: "self" }] },
  { id: "22130:constant:2", cardCode: "22130", lines: ["22130:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: { count: CAPTIVES, plus: 1 }, until: "whileSourceInPlay", target: "self" }] },
  { id: "22130:travel:1", cardCode: "22130", lines: ["22130:A:3"], timing: "travel", instructions: [{ verb: "RevealEncounter", who: "firstPlayer" }] },

  // 22131 Overseer's Whip (Surge is a keyword): attached to an enemy it counts as a Weapon with the Forced text; when that enemy attacks, the defending player deals 1 damage to an exhausted character he controls. When Revealed: attach to the Easterling enemy with the lowest engagement cost.
  CARRIED_WEAPON("22131", "22131:A:2"),
  { id: "22131:forced:1", cardCode: "22131", lines: ["22131:A:2"], timing: "forced", trigger: "enemyAttacks", subject: "host", instructions: [{ verb: "Pick", pick: { type: "character", control: "you", state: "exhausted" } }, { verb: "DamageCard", amount: 1, target: "picked" }] },
  {
    id: "22131:whenRevealed:1",
    cardCode: "22131",
    lines: ["22131:A:3"],
    timing: "whenRevealed",
    instructions: [
      { verb: "Pick", pick: { type: "enemy", control: "any", staging: true, trait: "Easterling", who: "firstPlayer", lowestEngagementCost: true } },
      { verb: "AttachSelfToPicked", unlimited: true, when: { kind: "canPick", pick: { type: "enemy", control: "any", staging: true, trait: "Easterling", who: "firstPlayer", lowestEngagementCost: true } } },
    ],
  },

  // 22132 Cruelty of Mordor: each player deals 1 damage to a character he controls; then each player chooses to deal 1 damage to each damaged character he controls or to raise his threat by 1 for each. Shadow: +2 Defense until the end of the phase.
  {
    id: "22132:whenRevealed:1",
    cardCode: "22132",
    lines: ["22132:A:1"],
    timing: "whenRevealed",
    instructions: [
      EACH_PLAYER([{ verb: "Pick", pick: MY_CHARACTER }, { verb: "DamageCard", amount: 1, target: "picked" }]),
      EACH_PLAYER([
        {
          verb: "Choose",
          who: "actor",
          options: [
            { id: "damage", instructions: [{ verb: "Each", pick: MY_DAMAGED, instructions: [{ verb: "DamageCard", amount: 1, target: "picked" }] }] },
            { id: "threat", instructions: [{ verb: "RaiseThreat", amount: { count: MY_DAMAGED }, who: "actor" }] },
          ],
        },
      ]),
    ],
  },
  { id: "22132:shadow:1", cardCode: "22132", lines: ["22132:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "defense", amount: 2, until: "endOfPhase", target: "attacker" }] },

  // 22133 Broken Captives: exhaust each damaged character; when none was ready to be exhausted by it, it gains surge and doomed 1 (read before the exhausting, so the characters it exhausts do not count as ready). Shadow: a Warden attacker makes an additional attack against the defending player.
  {
    id: "22133:whenRevealed:1",
    cardCode: "22133",
    lines: ["22133:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "GainSurge", when: { kind: "count", pick: { type: "character", control: "any", damaged: true, state: "ready" }, max: 0 } },
      { verb: "Doomed", amount: 1, when: { kind: "count", pick: { type: "character", control: "any", damaged: true, state: "ready" }, max: 0 } },
      { verb: "Each", pick: { type: "character", control: "any", damaged: true, state: "ready" }, instructions: [{ verb: "Exhaust", target: { kind: "picked" } }] },
    ],
  },
  { id: "22133:shadow:1", cardCode: "22133", lines: ["22133:A:2"], timing: "shadow", instructions: [{ verb: "ImmediateAttack", afterThis: true, when: { kind: "matches", card: "attacker", pick: WARDEN_TRAIT } }] },

  // 22135 Slaves of the Dark Lord. A:1 Setup: each Camp is already in the staging area; a random Captive is attached to each as its guarded objective, a random Warden lies faceup under each, then the deck is shuffled and locations are discarded from the top until one fewer than the
  // players, each added to the staging area. B:1 the Camps are immune to player card effects and no one travels to a Camp while a Warden is in play. B:2 Forced at the end of the round, each player raises threat by 1 for each Camp in the staging area. B:3 not defeated unless the players control all 3 Captives.
  {
    id: "22135:setup:1",
    cardCode: "22135",
    lines: ["22135:A:1"],
    timing: "setup",
    instructions: [
      { verb: "AttachRandomCaptives", codes: ["22124", "22125", "22126"] },
      { verb: "PlaceWardensUnderCamps", codes: ["22118", "22119", "22120"] },
      { verb: "ShuffleEncounterDeck" },
      { verb: "DiscardUntilEnemies", perPlayer: 1, less: 1, cardType: "location", to: "staging" },
    ],
  },
  { id: "22135:constant:1", cardCode: "22135", lines: ["22135:B:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "immuneToPlayerCards", amount: 1, until: "whileSourceInPlay", holders: CAMP_ANY }] },
  { id: "22135:constant:2", cardCode: "22135", lines: ["22135:B:1"], timing: "constant", condition: A_WARDEN, instructions: [{ verb: "Restrict", what: "travel", trait: "Camp" }] },
  { id: "22135:forced:1", cardCode: "22135", lines: ["22135:B:2"], timing: "forced", trigger: "endOfRound", instructions: [{ verb: "RaiseThreat", amount: { count: CAMPS_IN_STAGING }, who: "eachSeat" }] },
  { id: "22135:constant:3", cardCode: "22135", lines: ["22135:B:3"], timing: "constant", condition: { kind: "count", pick: CAPTIVES, max: 2 }, instructions: [{ verb: "Restrict", what: "advance" }] },

  // 22136 Lead the Revolt. A:1 When Revealed: each Warden in the victory display returns to the staging area; each other player discards from the top of the encounter deck until an enemy is discarded and adds it to the staging area. B:1 +10 quest points per player. B:2 Forced as the staging
  // step begins (the commitment is one step), each player who committed a character and is not engaged with a Warden reveals 1 encounter card. B:3 not defeated while a Warden is in play; defeating it wins the game.
  {
    id: "22136:whenRevealed:1",
    cardCode: "22136",
    lines: ["22136:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "AddSetAsideToStaging", code: "22118", outOfPlay: true },
      { verb: "AddSetAsideToStaging", code: "22119", outOfPlay: true },
      { verb: "AddSetAsideToStaging", code: "22120", outOfPlay: true },
      { verb: "DiscardUntilEnemies", perPlayer: 1, less: 1, to: "staging" },
    ],
  },
  { id: "22136:constant:1", cardCode: "22136", lines: ["22136:B:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "questPoints", amount: { players: true, times: 10 }, until: "whileSourceInPlay", target: "self" }] },
  {
    id: "22136:forced:1",
    cardCode: "22136",
    lines: ["22136:B:2"],
    timing: "forced",
    trigger: "stagingStepBegins",
    instructions: [EACH_PLAYER([{ verb: "RevealEncounter", who: "actor", when: { kind: "all", conditions: [{ kind: "canPick", pick: { type: "character", control: "you", committed: true } }, { kind: "count", pick: { ...WARDEN_TRAIT, engaged: "you" }, max: 0 }] } }])],
  },
  { id: "22136:constant:2", cardCode: "22136", lines: ["22136:B:3"], timing: "constant", condition: A_WARDEN, instructions: [{ verb: "Restrict", what: "advance" }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
