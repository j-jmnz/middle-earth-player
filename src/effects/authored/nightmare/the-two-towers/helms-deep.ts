import type { Condition, Effect, Instruction, PickSpec } from "../../../../catalog/boundary.ts";

// Helm's Deep Nightmare (deck 9068, data/printed/nightmare.json). The setup card prints no effect. The deck adds Host of Isengard (a staged Host pushes the quest forward), Bloodied Berserker, four locations of the Helm's Deep trait (Helm's Dike lowers every
// engagement cost and brings back an enemy, Hornburg Wall hardens the enemies, Glittering Caves skips the combat phase) and the treacheries Rain of Arrows and Crippling Weariness. The records of the base scenario are in src/effects/authored/helms-deep.ts.
// Rules: mec112.defense, mec112.toughness, rr.active-location, rr.travel, rr.explored, rr.lasting-effects, rr.when, rr.cannot, rr.step-7-2, faq.additional-attacks, faq.legolas-active-location (data/rules/entries.json); the readings are in docs/scenarios/the-two-towers/helms-deep.md (Helm's Deep Nightmare).
const DEFENSE = "143033";
const STAGE_4 = "143075";
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const ACTIVE: Condition = { kind: "sourceIn", zone: "activeLocation" };
const ACTIVE_LOCATION: PickSpec = { type: "location", control: "any", active: true };
const READY_CHARACTER: PickSpec = { type: "character", control: "you", state: "ready" };
// "Forced: When X is explored" (the location leaves play explored): the record hears it from the card itself, as the Hornburg's does (143037:A:2).
const WHEN_EXPLORED = { trigger: "leftPlay", subject: "self", condition: { kind: "subjectExplored" } } as const;
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
// "Discard a non-objective attachment you control".
const DISCARD_ATTACHMENT: Instruction[] = [{ verb: "Pick", pick: { type: "attachment", control: "you", nonObjective: true } }, { verb: "DiscardPicked" }];

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 906802 Host of Isengard (Toughness 2 and Cannot have attachments are keywords and a template). While it is in the staging area it gains a Forced: at the end of the round 1 progress goes on the current quest, bypassing the active location.
  { id: "906802:forced:1", cardCode: "906802", lines: ["906802:A:3"], timing: "forced", trigger: "endOfRound", condition: IN_STAGING, instructions: [{ verb: "AddStageProgress", amount: 1 }] },

  // 906803 Bloodied Berserker. Forced: when it is dealt a shadow card with no effect, either 2 progress goes on the active location, or it makes an additional attack against that player (dealt a new shadow card, faq.additional-attacks).
  // Shadow: +1 Attack (a template).
  {
    id: "906803:forced:1",
    cardCode: "906803",
    lines: ["906803:A:1"],
    timing: "forced",
    trigger: "attackResolved",
    subject: "self",
    condition: { kind: "shadowBlank" },
    // Once for each shadow card with no effect dealt to it: the event's X is how many it held.
    instructions: [
      {
        verb: "Repeat",
        times: { x: true },
        instructions: [
          {
            verb: "Choose",
            who: "actor",
            options: [
              { id: "progress", requires: { kind: "canPick", pick: ACTIVE_LOCATION }, instructions: [{ verb: "PlaceProgressOn", amount: 2, target: "activeLocation" }] },
              { id: "attack", instructions: [{ verb: "ImmediateAttack" }] },
            ],
          },
        ],
      },
    ],
  },

  // 906804 Helm's Dike. While it is the active location each enemy gets -10 engagement cost (the cost stops at 0). Forced: when it is explored the encounter discard pile is shuffled into the deck without it, cards are discarded from the top until an enemy is discarded
  // and that enemy is added to the staging area (no enemy: nothing).
  { id: "906804:constant:1", cardCode: "906804", lines: ["906804:A:1"], timing: "constant", condition: ACTIVE, instructions: [{ verb: "ModifyStat", stat: "engagementCost", amount: -10, until: "whileSourceInPlay", target: "enemies" }] },
  {
    id: "906804:forced:1",
    cardCode: "906804",
    lines: ["906804:A:2"],
    timing: "forced",
    ...WHEN_EXPLORED,
    instructions: [{ verb: "ShuffleEncounterDiscard", exceptSource: true }, { verb: "DiscardUntil", type: "enemy" }, { verb: "MoveEncounterCard", card: "picked", to: "staging" }],
  },

  // 906805 Hornburg Wall. Each enemy in play gains Toughness 1, staged or engaged. Forced: when it is explored each ally in play, any player's, exhausts. Shadow: discard a non-objective attachment you control.
  { id: "906805:constant:1", cardCode: "906805", lines: ["906805:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "toughness", amount: 1, until: "whileSourceInPlay", target: "enemies" }] },
  { id: "906805:forced:1", cardCode: "906805", lines: ["906805:A:2"], timing: "forced", ...WHEN_EXPLORED, instructions: [{ verb: "ExhaustEach", pick: { type: "ally", control: "any" } }] },
  { id: "906805:shadow:1", cardCode: "906805", lines: ["906805:A:3"], timing: "shadow", instructions: DISCARD_ATTACHMENT },

  // 906806 Glittering Caves (Immune to player card effects is a keyword). The players cannot travel here unless they are at stage 4B. While it is the active location the combat phase is skipped and at the end of the round it goes to the victory display
  // with its progress and each player raises threat by 2.
  { id: "906806:constant:1", cardCode: "906806", lines: ["906806:A:2"], timing: "constant", condition: { kind: "not", condition: { kind: "stageIsCurrent", code: STAGE_4 } }, instructions: [{ verb: "Restrict", what: "travel" }] },
  { id: "906806:constant:2", cardCode: "906806", lines: ["906806:A:3"], timing: "constant", condition: ACTIVE, instructions: [{ verb: "ModifyStat", stat: "skipCombat", amount: 1, until: "whileSourceInPlay", target: "table" }] },
  {
    id: "906806:forced:1",
    cardCode: "906806",
    lines: ["906806:A:3"],
    timing: "forced",
    trigger: "endOfRound",
    condition: ACTIVE,
    instructions: [{ verb: "RaiseThreat", amount: 2, who: "eachSeat" }, { verb: "AddSourceToVictory" }],
  },

  // 906807 Rain of Arrows. When Revealed: either 1 resource token is removed from The Defense of Helm's Deep (offered only while it holds one), or each location in the staging area, now and arriving later, gains Archery 1 until the end of the round.
  // Shadow: the attacking enemy makes an additional attack against the defending player after this one (dealt a new shadow card, faq.additional-attacks).
  {
    id: "906807:whenRevealed:1",
    cardCode: "906807",
    lines: ["906807:A:1"],
    timing: "whenRevealed",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "remove", requires: { kind: "tokens", code: DEFENSE, min: 1 }, instructions: [{ verb: "RemoveResourceTokens", code: DEFENSE, amount: 1 }] },
          { id: "archery", instructions: [{ verb: "ModifyStat", stat: "archery", amount: 1, until: "endOfRound", target: "stagingLocations" }] },
        ],
      },
    ],
  },
  { id: "906807:shadow:1", cardCode: "906807", lines: ["906807:A:2"], timing: "shadow", instructions: [{ verb: "AfterAttack", instructions: [{ verb: "ImmediateAttack" }] }] },

  // 906808 Crippling Weariness (Doomed 1 is a keyword). When Revealed: each player exhausts a character he controls and no player card effect readies a character this round (the refresh phase still does). Shadow: the defending character cannot ready this round, in the refresh phase too.
  {
    id: "906808:whenRevealed:1",
    cardCode: "906808",
    lines: ["906808:A:2"],
    timing: "whenRevealed",
    instructions: [EACH_PLAYER([{ verb: "Pick", pick: READY_CHARACTER }, { verb: "Exhaust", target: { kind: "picked" } }]), { verb: "ModifyStat", stat: "cannotReadyByPlayerCard", amount: 1, until: "endOfRound", target: "characters" }],
  },
  { id: "906808:shadow:1", cardCode: "906808", lines: ["906808:A:3"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "cannotReady", amount: 1, until: "endOfRound", target: "defender" }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
