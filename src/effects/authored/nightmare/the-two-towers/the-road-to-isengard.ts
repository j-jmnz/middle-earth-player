import type { Condition, Effect, Instruction, PickSpec } from "../../../../catalog/boundary.ts";

// The Road to Isengard Nightmare (deck 9069, data/printed/nightmare.json). The setup card removes Ent of Fangorn from the game when it leaves play. The deck presses the players' hands (Orthanc Archer, Half-orc of Isengard, Traitor of Many Colors discard random cards),
// adds two locations with a Wizardry line (Poisonous Shaft, Fortress of Isengard) and the treacheries Fire and Foul Fumes and Daunting Power. The records of the base scenario, whose Wizardry timing these cards use, are in src/effects/authored/the-road-to-isengard.ts.
// Rules: mec112.wizardry, mec112.peril, rr.printed, rr.removed-from-game, rr.replacement-effects, rr.when, rr.cannot, rr.step-7-2, rr.lasting-effects, rr.active-location, faq.additional-attacks, faq.enemy-attacks-outside-combat (data/rules/entries.json); the readings are in docs/scenarios/the-two-towers/the-road-to-isengard.md (The Road to Isengard Nightmare).
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const ACTIVE_LOCATION: PickSpec = { type: "location", control: "any", active: true };
const SARUMAN_ENEMY: PickSpec = { type: "enemy", control: "any", staging: true, names: ["Saruman"] };
const DAMAGED_CHARACTER: PickSpec = { type: "character", control: "you", damaged: true };
// A location's Wizardry line: answers the exploring of the card itself (mec112.wizardry) and is the effect TriggerWizardry runs (as 143055 to 143059 do).
const WIZARDRY = { timing: "forced", trigger: "wizardry", subject: "self", condition: { kind: "subjectExplored" } } as const satisfies Partial<Effect>;
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
// "X is the Threat of the active location": the current Threat, 0 with no active location.
const ACTIVE_THREAT = { stat: "threat" as const, of: "activeLocation" as const };

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 906901 The Road to Isengard Nightmare (setup card). Forced: when Ent of Fangorn leaves play it is removed from the game instead of staying in a pile.
  { id: "906901:forced:1", cardCode: "906901", lines: ["906901:A:2"], timing: "forced", trigger: "leftPlay", subject: { type: "card", control: "any", names: ["Ent of Fangorn"] }, instructions: [{ verb: "RemoveFromGame", card: "subject" }] },

  // 906902 Orthanc Archer (Peril and Archery 2 are keywords). When Revealed: the revealing player discards 1 random card from his hand and assigns damage among his characters, X the discarded card's printed cost (no card or no printed cost: 0).
  {
    id: "906902:whenRevealed:1",
    cardCode: "906902",
    lines: ["906902:A:2"],
    timing: "whenRevealed",
    instructions: [{ verb: "DiscardRandomFromHand", remember: true }, { verb: "AssignDamage", amount: { stat: "cost", of: "picked", printed: true }, pick: { type: "character", control: "you" } }],
  },

  // 906903 Half-orc of Isengard. Forced: when it attacks the defending player either discards 1 random card from his hand or it gets +3 Attack for this attack. Shadow: if this attack destroys a character, the defending player discards 1 random card.
  {
    id: "906903:forced:1",
    cardCode: "906903",
    lines: ["906903:A:1"],
    timing: "forced",
    trigger: "attacks",
    subject: "self",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "discard", requires: { kind: "handHasCard" }, instructions: [{ verb: "DiscardRandomFromHand" }] },
          { id: "attack", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 3, until: "endOfAttack", target: "self" }] },
        ],
      },
    ],
  },
  { id: "906903:shadow:1", cardCode: "906903", lines: ["906903:A:2"], timing: "shadow", instructions: [{ verb: "AfterAttack", instructions: [{ verb: "DiscardRandomFromHand", when: { kind: "x", min: 1 } }] }] },

  // 906904 Poisonous Shaft. While it is in the staging area no player card effect readies a damaged character. Wizardry: each player discards a damaged character he controls (a hero too).
  { id: "906904:constant:1", cardCode: "906904", lines: ["906904:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "cannotReadyByPlayerCard", amount: 1, until: "whileSourceInPlay", holders: { type: "character", control: "any", damaged: true } }] },
  {
    id: "906904:forced:1",
    cardCode: "906904",
    lines: ["906904:A:2"],
    ...WIZARDRY,
    instructions: [EACH_PLAYER([{ verb: "Pick", pick: DAMAGED_CHARACTER }, { verb: "Discard", target: { kind: "picked" }, when: { kind: "canPick", pick: DAMAGED_CHARACTER } }])],
  },

  // 906905 Fortress of Isengard. While it is in the staging area each Orc enemy in play, staged or engaged, gets +1 Threat, +1 Attack and +1 Defense. Wizardry: the topmost enemy of the encounter discard pile returns to the staging area.
  {
    id: "906905:constant:1",
    cardCode: "906905",
    lines: ["906905:A:1"],
    timing: "constant",
    condition: IN_STAGING,
    instructions: (["threat", "attack", "defense"] as const).map((stat): Instruction => ({ verb: "ModifyStat", stat, amount: 1, until: "whileSourceInPlay", target: "enemies", trait: "Orc" })),
  },
  { id: "906905:forced:1", cardCode: "906905", lines: ["906905:A:2"], ...WIZARDRY, instructions: [{ verb: "PickDiscardTop", types: ["enemy"] }, { verb: "MoveEncounterCard", card: "picked", to: "staging" }] },

  // 906906 Traitor of Many Colors (Peril, Surge). When Revealed: Saruman, in the staging area or engaged, makes an immediate attack against the revealing player where he is. Shadow: the defending player discards 1 random card, or the attacking enemy
  // makes an additional attack against him after this one (dealt a new shadow card, faq.additional-attacks).
  {
    id: "906906:whenRevealed:1",
    cardCode: "906906",
    lines: ["906906:A:2"],
    timing: "whenRevealed",
    instructions: [{ verb: "Pick", pick: SARUMAN_ENEMY }, { verb: "AttackFromStaging", orEngaged: true, when: { kind: "canPick", pick: SARUMAN_ENEMY } }],
  },
  {
    id: "906906:shadow:1",
    cardCode: "906906",
    lines: ["906906:A:3"],
    timing: "shadow",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "discard", requires: { kind: "handHasCard" }, instructions: [{ verb: "DiscardRandomFromHand" }] },
          { id: "attack", instructions: [{ verb: "AfterAttack", instructions: [{ verb: "ImmediateAttack" }] }] },
        ],
      },
    ],
  },

  // 906907 Fire and Foul Fumes. When Revealed: each player assigns X damage among the questing characters he controls, X the Threat of the active location; with no active location the card gains surge (Threat 0: no damage, no surge).
  // Shadow: the defending player assigns X damage among the characters he controls.
  {
    id: "906907:whenRevealed:1",
    cardCode: "906907",
    lines: ["906907:A:1"],
    timing: "whenRevealed",
    instructions: [
      EACH_PLAYER([{ verb: "AssignDamage", amount: ACTIVE_THREAT, pick: { type: "character", control: "you", committed: true } }]),
      { verb: "GainSurge", when: { kind: "not", condition: { kind: "canPick", pick: ACTIVE_LOCATION } } },
    ],
  },
  { id: "906907:shadow:1", cardCode: "906907", lines: ["906907:A:2"], timing: "shadow", instructions: [{ verb: "AssignDamage", amount: ACTIVE_THREAT, pick: { type: "character", control: "you" } }] },

  // 906908 Daunting Power. When Revealed: until the end of the round no character is declared as an attacker (a character entering later too); with no enemy engaged with any player each player raises his threat by 4. Shadow: the defending character cannot ready this round.
  {
    id: "906908:whenRevealed:1",
    cardCode: "906908",
    lines: ["906908:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "ModifyStat", stat: "cannotDeclareAttacks", amount: 1, until: "endOfRound", target: "table" },
      { verb: "RaiseThreat", amount: 4, who: "eachSeat", when: { kind: "count", pick: { type: "enemy", control: "any" }, max: 0 } },
    ],
  },
  { id: "906908:shadow:1", cardCode: "906908", lines: ["906908:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "cannotReady", amount: 1, until: "endOfRound", target: "defender" }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
