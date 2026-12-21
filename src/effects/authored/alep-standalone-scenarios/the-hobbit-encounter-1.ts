import type { Condition, Effect } from "../../../catalog/boundary.ts";
import { B_AT_LEAST_4, B_BELOW_4, BILBO_HERO, FIRST_READY_CHARACTER, IN_STAGING, MY_READY_CHARACTER, WHILE, eachPlayer } from "./the-hobbit-shared.ts";

// The encounter cards of the stages 2 and 3 of The Hobbit (503026 to 503033, 503042 to 503048; docs/scenarios/alep-standalone-scenarios/alep-the-hobbit.md, Readings). A Resolution line is a record of the timing `resolution`. The encounter cards a template writes
// (When Revealed that adds a card, keywords) need no record here.
const TOM = "503027";
const RESOLUTION = { timing: "resolution" } as const;
// An option that cannot be resolved in full cannot be chosen (alep.errata.302066).
const TWO_IN_HAND: Condition = { kind: "count", pick: { type: "card", control: "you", from: "hand" }, min: 2 };
// An option that removes progress can be chosen only when the main quest holds that much (and, for Battle Warg, while B is below 4).
const CAN_REMOVE = (progress: number, belowFour: boolean): Condition => (belowFour ? { kind: "all", conditions: [{ kind: "hobbit", is: "boonsBelow", min: 4 }, { kind: "hobbit", is: "progressAtLeast", min: progress }] } : { kind: "hobbit", is: "progressAtLeast", min: progress });
const ENGAGED_WITH_ALL = (["engagedWithAll", "cannotBeEngaged", "attackableByAny"] as const).map((stat) => ({ verb: "ModifyStat" as const, stat, amount: 1, ...WHILE, target: "self" as const }));

export const STAGE_TWO_RECORDS: readonly Effect[] = [
  // 503026 Troll Sacks: Resolution, 1 damage to each character in play when Tom, Bert, and William is in play.
  { id: "503026:resolution:1", cardCode: "503026", lines: ["503026:A:2"], ...RESOLUTION, condition: { kind: "inPlay", code: TOM, is: true }, instructions: [{ verb: "DamageEach", amount: 1, pick: { type: "character", control: "any" } }] },
  // 503027 Tom, Bert, and William: X is 5 plus 4 Per Player hit points; no attachments; stays in the staging area, considered engaged with each player; its excess damage goes to other characters the defending player controls.
  {
    id: "503027:constant:1",
    cardCode: TOM,
    lines: ["503027:A:1"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "hitPoints", amount: { players: true, times: 4, plus: 5 }, ...WHILE, target: "self" },
      { verb: "ModifyStat", stat: "cannotHaveAttachments", amount: 1, ...WHILE, target: "self" },
      { verb: "ModifyStat", stat: "cannotLeaveStaging", amount: 1, ...WHILE, target: "self" },
      { verb: "ModifyStat", stat: "leavesStagingWhenDefeated", amount: 1, ...WHILE, target: "self" },
      ...ENGAGED_WITH_ALL,
    ],
  },
  { id: "503027:constant:2", cardCode: TOM, lines: ["503027:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "excessToDamage", amount: 1, ...WHILE, target: "self" }] },
  // 503028 Muck Adder: A:1 is the rule of the Adventure objective (hobbit/piles.ts keeps it engaged); A:2 after it damages a character, 2 more damage on that character.
  { id: "503028:constant:1", cardCode: "503028", lines: ["503028:A:1"], timing: "constant", instructions: [] },
  { id: "503028:forced:1", cardCode: "503028", lines: ["503028:A:2"], timing: "forced", trigger: "attackDamagedCharacter", subject: "self", instructions: [{ verb: "DamageCard", amount: 2, target: "other" }] },
  // 503029 Hoarwell River: each enemy +1 Attack while it is in the staging area; Travel: the first player exhausts a hero; Resolution: in the staging area, each player raises their threat by 2.
  { id: "503029:constant:1", cardCode: "503029", lines: ["503029:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, ...WHILE, target: "enemies" }] },
  { id: "503029:travel:1", cardCode: "503029", lines: ["503029:A:2"], timing: "travel", instructions: [{ verb: "Pick", pick: { type: "hero", control: "any", state: "ready" } }, { verb: "Exhaust", target: { kind: "picked" } }] },
  { id: "503029:resolution:1", cardCode: "503029", lines: ["503029:A:3"], ...RESOLUTION, condition: IN_STAGING, instructions: [{ verb: "RaiseThreat", amount: 2, who: "eachSeat" }] },
  // 503030 Lone-lands: Response when explored, 1 resource to Bilbo; Resolution: in the staging area, 1 resource leaves Bilbo's pool.
  { id: "503030:response:1", cardCode: "503030", lines: ["503030:A:1"], timing: "response", trigger: "locationExplored", subject: "self", instructions: [{ verb: "Pick", pick: BILBO_HERO }, { verb: "AddResources", amount: 1, to: "picked" }] },
  { id: "503030:resolution:1", cardCode: "503030", lines: ["503030:A:2"], ...RESOLUTION, condition: IN_STAGING, instructions: [{ verb: "Pick", pick: BILBO_HERO }, { verb: "DiscardResources", amount: 1, target: "picked" }] },
  // 503031 No Campfire: the first player raises their threat by 4 or distributes 4 damage among their characters. Shadow: raise your threat by 1.
  {
    id: "503031:whenRevealed:1",
    cardCode: "503031",
    lines: ["503031:A:2"],
    timing: "whenRevealed",
    instructions: [{ verb: "Choose", who: "firstPlayer", options: [{ id: "threat", instructions: [{ verb: "RaiseThreat", amount: 4, who: "firstPlayer" }] }, { id: "damage", instructions: [{ verb: "AssignDamage", amount: 4, pick: { type: "character", control: "any", controlledBy: "firstPlayer" } }] }] }],
  },
  { id: "503031:shadow:1", cardCode: "503031", lines: ["503031:A:3"], timing: "shadow", instructions: [{ verb: "RaiseThreat", amount: 1, who: "actor" }] },
  // 503032 Mince Them Fine: each player with 2 or more allies discards one; when no character was discarded, reveal an encounter card. Shadow: discard an attachment you control.
  {
    id: "503032:whenRevealed:1",
    cardCode: "503032",
    lines: ["503032:A:1"],
    timing: "whenRevealed",
    instructions: [
      eachPlayer([{ verb: "Pick", pick: { type: "ally", control: "you" }, when: { kind: "count", pick: { type: "ally", control: "you" }, min: 2 } }, { verb: "Discard", target: { kind: "picked" }, when: { kind: "count", pick: { type: "ally", control: "you" }, min: 2 } }]),
      { verb: "RevealEncounter", when: { kind: "noneDiscarded" } },
    ],
  },
  { id: "503032:shadow:1", cardCode: "503032", lines: ["503032:A:2"], timing: "shadow", instructions: [{ verb: "Pick", pick: { type: "attachment", control: "you" } }, { verb: "Discard", target: { kind: "picked" } }] },
  // 503033 Roaring Pines: at the end of the staging step each player either discards 2 cards from their hand or reveals an encounter card; with B at 4 or more the first player chooses one player who does both.
  {
    id: "503033:forced:1",
    cardCode: "503033",
    lines: ["503033:A:1"],
    timing: "forced",
    trigger: "stagingStepEnds",
    instructions: [
      { verb: "Pick", pick: { type: "player", control: "any", who: "firstPlayer" }, when: B_AT_LEAST_4 },
      eachPlayer([
        {
          verb: "Choose",
          who: "actor",
          options: [
            { id: "discard", requires: { kind: "all", conditions: [{ kind: "hobbit", is: "mayChoose" }, TWO_IN_HAND] }, instructions: [{ verb: "DiscardFromHand", amount: 2 }] },
            { id: "reveal", requires: { kind: "hobbit", is: "mayChoose" }, instructions: [{ verb: "RevealEncounter" }] },
            { id: "both", requires: { kind: "hobbit", is: "mustBoth" }, instructions: [{ verb: "DiscardFromHand", amount: 2 }, { verb: "RevealEncounter" }] },
          ],
        },
      ]),
    ],
  },
];

export const STAGE_THREE_RECORDS: readonly Effect[] = [
  // 503042 Treetops: X is 4 Per Player quest points (immune to player card effects is a keyword); Response when explored, earn Guest of Eagles.
  { id: "503042:constant:1", cardCode: "503042", lines: ["503042:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "questPoints", amount: { players: true, times: 4 }, ...WHILE, target: "self" }] },
  { id: "503042:response:1", cardCode: "503042", lines: ["503042:A:2"], timing: "response", trigger: "locationExplored", subject: "self", instructions: [{ verb: "EarnBoon", code: "503013" }] },
  // 503043 Battle Warg: after it engages you, 2 progress leave the main quest or it attacks at once, both with B at 4 or more. Shadow: 1 damage to the defending character.
  {
    id: "503043:forced:1",
    cardCode: "503043",
    lines: ["503043:A:1"],
    timing: "forced",
    trigger: "engaged",
    subject: "self",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "progress", requires: CAN_REMOVE(2, true), instructions: [{ verb: "RemoveProgressFromQuest", amount: 2 }] },
          { id: "attack", requires: B_BELOW_4, instructions: [{ verb: "ImmediateAttack" }] },
          { id: "both", requires: B_AT_LEAST_4, instructions: [{ verb: "RemoveProgressFromQuest", amount: 2 }, { verb: "ImmediateAttack" }] },
        ],
      },
    ],
  },
  { id: "503043:shadow:1", cardCode: "503043", lines: ["503043:A:2"], timing: "shadow", instructions: [{ verb: "DamageCard", amount: 1, target: "defender" }] },
  // 503044 Mountain Warg: dealt a shadow card with no effect, it returns to the staging area after its attack or gets +B Attack for that attack.
  {
    id: "503044:forced:1",
    cardCode: "503044",
    lines: ["503044:A:1"],
    timing: "forced",
    trigger: "shadowsResolved",
    subject: "self",
    condition: { kind: "shadowBlank" },
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "staging", instructions: [{ verb: "AfterAttack", instructions: [{ verb: "ReturnToStaging", target: { kind: "self" } }] }] },
          { id: "attack", instructions: [{ verb: "ModifyStat", stat: "attack", amount: { hobbitBoons: true }, until: "endOfAttack", target: "self" }] },
        ],
      },
    ],
  },
  // 503045 Angry Warg: +1 Attack with an active location; when it attacks, the character with the most damage must be declared (the same rule as Ravenous Warg).
  { id: "503045:constant:1", cardCode: "503045", lines: ["503045:A:1"], timing: "constant", condition: { kind: "count", pick: { type: "location", control: "any", active: true }, min: 1 }, instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, ...WHILE, target: "self" }] },
  { id: "503045:forced:1", cardCode: "503045", lines: ["503045:A:2"], timing: "forced", trigger: "attacks", instructions: [{ verb: "MustDefendMostDamaged" }] },
  // 503046 Goblin Driver: the first player exhausts a character they control or removes 1 progress from the main quest. Shadow: exhaust a character you control.
  {
    id: "503046:whenRevealed:1",
    cardCode: "503046",
    lines: ["503046:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "Choose", who: "firstPlayer", options: [{ id: "exhaust", requires: { kind: "canPick", pick: FIRST_READY_CHARACTER }, instructions: [{ verb: "Pick", pick: FIRST_READY_CHARACTER }, { verb: "Exhaust", target: { kind: "picked" } }] }, { id: "progress", requires: CAN_REMOVE(1, false), instructions: [{ verb: "RemoveProgressFromQuest", amount: 1 }] }] }],
  },
  { id: "503046:shadow:1", cardCode: "503046", lines: ["503046:A:2"], timing: "shadow", instructions: [{ verb: "Pick", pick: MY_READY_CHARACTER }, { verb: "Exhaust", target: { kind: "picked" } }] },
  // 503047 Lower Gate Sentries: the first player exhausts Bilbo's Magic Ring and spends 1 Baggins resource to give it -2 Threat and -2 Attack until the end of the round.
  {
    id: "503047:action:1",
    cardCode: "503047",
    lines: ["503047:A:1"],
    timing: "action",
    condition: { kind: "all", conditions: [{ kind: "firstPlayer" }, { kind: "bagginsAtLeast", amount: 1 }] },
    // Bilbo's Magic Ring lies in the boons area, controlled by nobody: the cost reads the acting player as its controller (core exhaustCode).
    cost: { kind: "exhaustCode", code: "503011" },
    instructions: [{ verb: "SpendBaggins", amount: 1 }, { verb: "ModifyStat", stat: "threat", amount: -2, until: "endOfRound", target: "self" }, { verb: "ModifyStat", stat: "attack", amount: -2, until: "endOfRound", target: "self" }],
  },
  // 503048 Swarming Goblins: at the beginning of the combat phase it makes an immediate attack, and a second one with B at 4 or more. Shadow: engage it and deal it a shadow card.
  {
    id: "503048:forced:1",
    cardCode: "503048",
    lines: ["503048:A:1"],
    timing: "forced",
    trigger: "beginningOfPhase",
    condition: { kind: "phase", is: "Combat" },
    instructions: [{ verb: "ImmediateAttack" }, { verb: "ImmediateAttack", when: B_AT_LEAST_4 }],
  },
  { id: "503048:shadow:1", cardCode: "503048", lines: ["503048:A:2"], timing: "shadow", instructions: [{ verb: "EngageShadowCard" }, { verb: "DealShadowTo", target: "self", when: { kind: "sourceIn", zone: "engaged" } }] },
];
