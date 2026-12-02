import type { Condition, Effect, PickSpec } from "../../../../catalog/boundary.ts";

// The Voyage Across Belegaer Nightmare (deck 9046, data/printed/nightmare.json). The setup card's lines are inert (the recipe is the build's). The two stage 2 cards join the quest deck the Setup of stage 1 shuffles (11016:A:1) and read the Heading and the Corsair
// Warship; Brash Corsair attacks when the engaged player exhausts a Ship objective; Sahír's Pursuer makes the first player engage it or shift the heading; Open Waters and Shattered Sea read the Ship enemies and the Heading; Rogue Wave, Dreams of Númenor and Raging
// Squall make the players exhaust ships, take damage, set the heading to Storm or lose the Sailing test's characters to a Squall. New: the verbs `SetHeadingWorst` and `DamageSailors`, the trigger `discardedInSailing` and the heading conditions `cloud` and `rain`, in the sea family.
// The readings are in docs/scenarios/dream-chaser/voyage-across-belegaer.md (Nightmare).
// Rules: dcce.heading, dcce.sailing-tests, dcce.ship-objectives, dcce.ship-enemies, rr.search, rr.forced, rr.after, rr.travel, rr.cost, rr.effects, rr.modifiers, rr.shadow-effects, rr.cancel, faq.additional-attacks, faq.enemy-attacks-outside-combat (data/rules/entries.json).
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const OFF_COURSE: Condition = { kind: "heading", is: "offCourse" };
const ON_COURSE: Condition = { kind: "heading", is: "onCourse" };
const WORST: Condition = { kind: "heading", is: "worst" };
const END_OF_QUEST: Condition = { kind: "phase", is: "Quest" };
const END_OF_ENCOUNTER: Condition = { kind: "phase", is: "Encounter" };
const YOUR_SHIP: PickSpec = { type: "character", control: "you", trait: "Ship" };
const READY_YOUR_SHIP: PickSpec = { type: "character", control: "you", trait: "Ship", state: "ready" };
const READY_SHIP: PickSpec = { type: "character", control: "any", trait: "Ship", state: "ready", who: "firstPlayer" };
const WARSHIP: PickSpec = { type: "enemy", control: "any", staging: true, names: ["Corsair Warship"] };
// The Ship enemies: enemy cards of the Ship-enemy type. Sahír's Pursuer prints the Ship trait on an ENEMY card and is no ship (docs/scenarios/dream-chaser.md, Ships, sailing and the City of Corsairs).
const SHIP_ENEMY: PickSpec = { type: "enemy", control: "any", staging: true, trait: "Ship", exceptNames: ["Sahír's Pursuer"] };
const QUEST_CARDS_WON: PickSpec = { type: "card", control: "any", from: "victory", questCardType: true };
const CORSAIR_WARSHIP = "11058";

// "When this stage is defeated ... look at the top N stages of the quest deck and advance to one of your choice": the stage definition carries the verb (rules/families/quest/order.ts); the record has the `constant` timing only because every record needs one.
const lookAtStages = (code: string, line: string, count: number): Effect => ({ id: `${code}:constant:1`, cardCode: code, lines: [line], timing: "constant", instructions: [{ verb: "LookAtStages", count }] });

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 904602 Corsair Confrontation. A:1: the first player searches the encounter deck, discard pile and victory display for 1 Corsair Warship and adds it to the staging area. B:2: at the end of the quest phase with no Corsair Warship in play, the stage is defeated.
  { id: "904602:whenRevealed:1", cardCode: "904602", lines: ["904602:A:1"], timing: "whenRevealed", instructions: [{ verb: "SearchMove", code: CORSAIR_WARSHIP, to: "staging", victory: true }, { verb: "ShuffleEncounterDeck" }] },
  {
    id: "904602:forced:1",
    cardCode: "904602",
    lines: ["904602:B:2"],
    timing: "forced",
    trigger: "endOfPhase",
    condition: { kind: "all", conditions: [END_OF_QUEST, { kind: "count", pick: WARSHIP, max: 0 }] },
    instructions: [{ verb: "AdvanceStage" }],
  },
  lookAtStages("904602", "904602:B:3", 2),

  // 904603 Lost at Sea. A:1: the heading is set to Storm. B:2: the first Sailing success symbol of each test is cancelled. B:3: at the end of the quest phase on-course the stage is defeated. B:4: the first player looks at the top 3 stages (the stage has no quest points, so it is only ever defeated on-course).
  { id: "904603:whenRevealed:1", cardCode: "904603", lines: ["904603:A:1"], timing: "whenRevealed", instructions: [{ verb: "SetHeadingWorst" }] },
  { id: "904603:constant:1", cardCode: "904603", lines: ["904603:B:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "sailingCancel", amount: 1, until: "whileSourceInPlay", target: "table" }] },
  { id: "904603:forced:1", cardCode: "904603", lines: ["904603:B:3"], timing: "forced", trigger: "endOfPhase", condition: { kind: "all", conditions: [END_OF_QUEST, ON_COURSE] }, instructions: [{ verb: "AdvanceStage" }] },
  { id: "904603:constant:2", cardCode: "904603", lines: ["904603:B:4"], timing: "constant", instructions: [{ verb: "LookAtStages", count: 3 }] },

  // 904604 Brash Corsair. Each Ship objective the engaged player exhausts, by any cause, brings one immediate attack (the Corsair attacks only while engaged: with no engaged player there is none to exhaust).
  { id: "904604:forced:1", cardCode: "904604", lines: ["904604:A:1"], timing: "forced", trigger: "shipExhausted", subject: YOUR_SHIP, condition: { kind: "sourceIn", zone: "engaged" }, instructions: [{ verb: "ImmediateAttackBy", target: "self" }] },

  // 904605 Sahír's Pursuer (Boarding 1 and "Cannot have attachments" are the keyword and the template's). A:2: at the end of the encounter phase, in the staging area, the first player engages it or shifts the heading off-course; the shift is offered only while it can change the heading.
  {
    id: "904605:forced:1",
    cardCode: "904605",
    lines: ["904605:A:2"],
    timing: "forced",
    trigger: "endOfPhase",
    condition: { kind: "all", conditions: [END_OF_ENCOUNTER, IN_STAGING] },
    instructions: [
      {
        verb: "Choose",
        who: "firstPlayer",
        options: [
          { id: "engage", instructions: [{ verb: "EngageFirstPlayer" }] },
          { id: "shift", requires: { kind: "not", condition: WORST }, instructions: [{ verb: "ShiftHeading", direction: "offCourse" }] },
        ],
      },
    ],
  },

  // 904606 Open Waters. A:1: while it is in the staging area each Ship enemy gets -5 engagement cost and +1 Threat. A:2 (Travel): the first player picks the player who exhausts a ready Ship objective; with none the players cannot travel here.
  { id: "904606:constant:1", cardCode: "904606", lines: ["904606:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "engagementCost", amount: -5, until: "whileSourceInPlay", holders: SHIP_ENEMY }, { verb: "ModifyStat", stat: "threat", amount: 1, until: "whileSourceInPlay", holders: SHIP_ENEMY }] },
  { id: "904606:travel:1", cardCode: "904606", lines: ["904606:A:2"], timing: "travel", instructions: [{ verb: "Pick", pick: READY_SHIP }, { verb: "Exhaust", target: { kind: "picked" } }] },

  // 904607 Shattered Sea. The three lines are independent: Cloud +2, Rain +4, Storm +6 Threat and quest points, read as the heading stands.
  ...([["904607:A:1", "cloud", 2], ["904607:A:2", "rain", 4], ["904607:A:3", "worst", 6]] as const).map(([line, setting, amount], at): Effect => ({
    id: `904607:constant:${at + 1}`,
    cardCode: "904607",
    lines: [line],
    timing: "constant",
    instructions: [{ verb: "ModifyStat", stat: "threat", amount, until: "whileSourceInPlay", target: "self", when: { kind: "heading", is: setting } }, { verb: "ModifyStat", stat: "questPoints", amount, until: "whileSourceInPlay", target: "self", when: { kind: "heading", is: setting } }],
  })),

  // 904608 Rogue Wave. A:1: each player in player order exhausts a ready Ship objective he controls or distributes 4 damage among his characters (6 off-course); the exhaust is offered only with a ready ship. A:2 (Shadow): +1 Attack for each quest card in the victory display.
  {
    id: "904608:whenRevealed:1",
    cardCode: "904608",
    lines: ["904608:A:1"],
    timing: "whenRevealed",
    instructions: [
      {
        verb: "ForEachPlayer",
        order: "firstFirst",
        instructions: [
          {
            verb: "Choose",
            who: "actor",
            options: [
              { id: "exhaust", requires: { kind: "canPick", pick: READY_YOUR_SHIP }, instructions: [{ verb: "Pick", pick: READY_YOUR_SHIP }, { verb: "Exhaust", target: { kind: "picked" } }] },
              { id: "damage", instructions: [{ verb: "AssignDamage", amount: 4, pick: { type: "character", control: "you" }, when: { kind: "not", condition: OFF_COURSE } }, { verb: "AssignDamage", amount: 6, pick: { type: "character", control: "you" }, when: OFF_COURSE }] },
            ],
          },
        ],
      },
    ],
  },
  { id: "904608:shadow:1", cardCode: "904608", lines: ["904608:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: { count: QUEST_CARDS_WON }, until: "endOfAttack", target: "attacker" }] },

  // 904609 Dreams of Númenor. A:1: the first player sets the heading to Storm or exhausts every ally in play (ship objectives included); each option is offered only if it can change the game. A:2 (Shadow): off-course, the attacker makes an additional attack after this one.
  {
    id: "904609:whenRevealed:1",
    cardCode: "904609",
    lines: ["904609:A:1"],
    timing: "whenRevealed",
    instructions: [
      {
        verb: "Choose",
        who: "firstPlayer",
        options: [
          { id: "storm", requires: { kind: "not", condition: WORST }, instructions: [{ verb: "SetHeadingWorst" }] },
          { id: "exhaust", requires: { kind: "canPick", pick: { type: "ally", control: "any", state: "ready" } }, instructions: [{ verb: "ExhaustEach", pick: { type: "ally", control: "any", state: "ready" } }] },
        ],
      },
    ],
  },
  { id: "904609:shadow:1", cardCode: "904609", lines: ["904609:A:2"], timing: "shadow", instructions: [{ verb: "AfterAttack", when: OFF_COURSE, instructions: [{ verb: "ImmediateAttack" }] }] },

  // 904610 Raging Squall (Surge is a keyword). A:2: after it is discarded from the encounter deck by a Sailing test, 1 damage to each character committed to that test.
  { id: "904610:forced:1", cardCode: "904610", lines: ["904610:A:2"], timing: "forced", trigger: "discardedInSailing", subject: "self", instructions: [{ verb: "DamageSailors", amount: 1 }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
