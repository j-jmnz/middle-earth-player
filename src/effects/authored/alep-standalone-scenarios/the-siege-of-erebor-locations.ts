import type { Effect } from "../../../catalog/boundary.ts";
import { ATTACHED, DALE, EASTERN_DEFENSES, EREBOR, MY_ALLY, MY_HERO, QUESTED_HERE, RIVERLANDS, WHILE, siegeIs } from "./the-siege-of-erebor-shared.ts";

// The eleven locations of The Siege of Erebor (502017 to 502027). Each one lies at the stage its mark names. "Explored as the active location" is `activeExplored`, "explored" `locationExplored`. Treasure Hoard and Lonely Mountain Armoury attach to Erebor's main quest
// (they are no longer locations and do not go to the victory display), and the line they print about the attachment is a record of its own that holds while the card is attached. Readings: docs/scenarios/alep-standalone-scenarios/the-siege-of-erebor.md (Readings).
const REVEAL_ONE: Effect["instructions"] = [{ verb: "RevealEncounter", who: "firstPlayer" }];

export const LOCATION_RECORDS: readonly Effect[] = [
  // 502017 Esgaroth. A:1 Travel: reveal 1 encounter card. A:2 when explored as the active location it goes to the victory display; then The Riverlands cannot take damage until the beginning of the next round.
  { id: "502017:travel:1", cardCode: "502017", lines: ["502017:A:1"], timing: "travel", instructions: REVEAL_ONE },
  { id: "502017:response:1", cardCode: "502017", lines: ["502017:A:2"], timing: "response", trigger: "activeExplored", subject: "self", instructions: [{ verb: "AddToVictory", target: "self" }, { verb: "BarMainQuestDamage", quest: { code: RIVERLANDS } }] },

  // 502018 Ravenhill. A:1 Travel: reveal 1 encounter card. A:2 when explored as the active location it goes to the victory display; then 1 damage is healed from each main quest. A:3 Shadow: choose a main quest and heal 1 damage from it.
  { id: "502018:travel:1", cardCode: "502018", lines: ["502018:A:1"], timing: "travel", instructions: REVEAL_ONE },
  { id: "502018:response:1", cardCode: "502018", lines: ["502018:A:2"], timing: "response", trigger: "activeExplored", subject: "self", instructions: [{ verb: "AddToVictory", target: "self" }, { verb: "HealMainQuest", amount: 1, quest: "each" }] },
  { id: "502018:shadow:1", cardCode: "502018", lines: ["502018:A:3"], timing: "shadow", instructions: [{ verb: "HealMainQuest", amount: 1, quest: "chosen" }] },

  // 502019 City Walls. A:1 Forced at the end of the round: 1 damage goes on it; then with 3 damage on it, it is discarded and Dale takes 2 damage. A:2 Shadow: either 1 damage on the main quest or the attacking enemy gets +2 Attack.
  {
    id: "502019:forced:1",
    cardCode: "502019",
    lines: ["502019:A:1"],
    timing: "forced",
    trigger: "endOfRound",
    instructions: [{ verb: "DamageCard", amount: 1, target: "self" }, { verb: "DamageMainQuest", amount: 2, quest: { code: DALE }, when: { kind: "siege", is: "selfDamageAtLeast", base: 3 } }, { verb: "Discard", target: { kind: "self" }, when: { kind: "siege", is: "selfDamageAtLeast", base: 3 } }],
  },
  {
    id: "502019:shadow:1",
    cardCode: "502019",
    lines: ["502019:A:2"],
    timing: "shadow",
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "damage", instructions: [{ verb: "DamageMainQuest", amount: 1, quest: "this" }] }, { id: "attack", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 2, until: "endOfAttack", target: "attacker" }] }] }],
  },

  // 502020 Easterling Supply Camp. A:1 Forced at the end of the round: 1 damage goes on The Eastern Defenses. A:2 after it is explored 2 damage is healed from The Eastern Defenses.
  { id: "502020:forced:1", cardCode: "502020", lines: ["502020:A:1"], timing: "forced", trigger: "endOfRound", instructions: [{ verb: "DamageMainQuest", amount: 1, quest: { code: EASTERN_DEFENSES } }] },
  { id: "502020:response:1", cardCode: "502020", lines: ["502020:A:2"], timing: "response", trigger: "locationExplored", subject: "self", instructions: [{ verb: "HealMainQuest", amount: 2, quest: { code: EASTERN_DEFENSES } }] },

  // 502021 The River Running. A:1 When Revealed: 1 damage on The Riverlands and 1 more for each other copy in The Riverlands' staging area. A:2 Travel: each player at this stage discards 1 card at random from their hand. A:3 Shadow: 1 damage on the eastmost main quest.
  { id: "502021:whenRevealed:1", cardCode: "502021", lines: ["502021:A:1"], timing: "whenRevealed", instructions: [{ verb: "DamageMainQuest", amount: { siegeCopies: true, plus: 1 }, quest: { code: RIVERLANDS } }] },
  { id: "502021:travel:1", cardCode: "502021", lines: ["502021:A:2"], timing: "travel", instructions: [{ verb: "ForEachPlayer", order: "firstFirst", seats: "atStage", instructions: [{ verb: "DiscardRandomFromHand" }] }] },
  { id: "502021:shadow:1", cardCode: "502021", lines: ["502021:A:3"], timing: "shadow", instructions: [{ verb: "DamageMainQuest", amount: 1, quest: "eastmost" }] },

  // 502022 Eaves of Mirkwood. A:1 Travel: choose a main quest and deal 1 damage to it. A:2 Forced after it leaves play from the staging area: 2 damage among the main quests in play.
  { id: "502022:travel:1", cardCode: "502022", lines: ["502022:A:1"], timing: "travel", instructions: [{ verb: "DamageMainQuest", amount: 1, quest: "chosen" }] },
  { id: "502022:forced:1", cardCode: "502022", lines: ["502022:A:2"], timing: "forced", trigger: "leftStagingArea", subject: "self", instructions: [{ verb: "SpreadMainQuestDamage", amount: 2, anywhere: true }] },

  // 502023 The Desolation of Smaug. A:1 Forced after another location enters this stage's staging area: 1 damage on The Riverlands; a player at this stage may discard an ally they control to cancel it. A:2 Shadow: 1 damage on the defending character or on the main quest.
  {
    id: "502023:forced:1",
    cardCode: "502023",
    lines: ["502023:A:1"],
    timing: "forced",
    trigger: "addedToStaging",
    subject: { type: "location", control: "any", other: true },
    condition: siegeIs("subjectHere"),
    instructions: [
      { verb: "ForEachPlayer", order: "firstFirst", seats: "atStage", instructions: [{ verb: "Choose", who: "actor", options: [{ id: "cancel", requires: { kind: "canPick", pick: MY_ALLY }, instructions: [{ verb: "Pick", pick: MY_ALLY }, { verb: "DiscardPicked" }, { verb: "CancelEffect" }] }, { id: "keep", instructions: [] }] }] },
      { verb: "DamageMainQuest", amount: 1, quest: { code: RIVERLANDS } },
    ],
  },
  {
    id: "502023:shadow:1",
    cardCode: "502023",
    lines: ["502023:A:2"],
    timing: "shadow",
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "defender", instructions: [{ verb: "DamageCard", amount: 1, target: "defender" }] }, { id: "quest", instructions: [{ verb: "DamageMainQuest", amount: 1, quest: "this" }] }] }],
  },

  // 502024 City Gates. A:1 after it is explored 1 player at this stage may spend 1 resource to place 1 resource token on Dale; the next time Dale would take damage the token goes and the damage is 1 less.
  { id: "502024:response:1", cardCode: "502024", lines: ["502024:A:1"], timing: "response", trigger: "locationExplored", subject: "self", anyPlayer: true, condition: siegeIs("actorHere"), cost: { kind: "resources", amount: 1 }, instructions: [{ verb: "ShieldMainQuest", quest: { code: DALE } }] },

  // 502025 City Streets. A:1 When Revealed: 1 damage on Dale. A:2 Shadow: the defending character uses its Attack instead of its Defense for this attack.
  { id: "502025:whenRevealed:1", cardCode: "502025", lines: ["502025:A:1"], timing: "whenRevealed", instructions: [{ verb: "DamageMainQuest", amount: 1, quest: { code: DALE } }] },
  { id: "502025:shadow:1", cardCode: "502025", lines: ["502025:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "defenseFromAttack", amount: 1, until: "endOfAttack", target: "defender" }] },

  // 502026 Treasure Hoard. A:1 when explored as the active location it attaches to Erebor; attached it counts as an attachment with the text: after questing successfully at this stage each player at this stage adds 2 resources to the pool of 1 hero they control. A:2 Shadow: add 2 resources to the pool of a hero you control.
  { id: "502026:response:1", cardCode: "502026", lines: ["502026:A:1"], timing: "response", trigger: "activeExplored", subject: "self", instructions: [{ verb: "AttachToMainQuest", quest: { code: EREBOR } }] },
  {
    id: "502026:response:2",
    cardCode: "502026",
    lines: ["502026:A:1"],
    timing: "response",
    trigger: "questSucceeded",
    condition: { kind: "all", conditions: [ATTACHED, QUESTED_HERE] },
    instructions: [{ verb: "ForEachPlayer", order: "firstFirst", seats: "atStage", instructions: [{ verb: "Pick", pick: MY_HERO }, { verb: "AddResources", amount: 2, to: "picked" }] }],
  },
  { id: "502026:shadow:1", cardCode: "502026", lines: ["502026:A:2"], timing: "shadow", instructions: [{ verb: "Pick", pick: MY_HERO }, { verb: "AddResources", amount: 2, to: "picked" }] },

  // 502027 Lonely Mountain Armoury. A:1 when explored as the active location it attaches to Erebor; attached it counts as an attachment with the text: in the combat phase characters at this stage get +1 Attack and +1 Defense. A:2 Shadow: 2 damage on the attacking enemy.
  { id: "502027:response:1", cardCode: "502027", lines: ["502027:A:1"], timing: "response", trigger: "activeExplored", subject: "self", instructions: [{ verb: "AttachToMainQuest", quest: { code: EREBOR } }] },
  {
    id: "502027:constant:1",
    cardCode: "502027",
    lines: ["502027:A:1"],
    timing: "constant",
    condition: { kind: "all", conditions: [ATTACHED, { kind: "phase", is: "Combat" }] },
    instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, ...WHILE, holders: { type: "character", control: "any", atSourceStage: true } }, { verb: "ModifyStat", stat: "defense", amount: 1, ...WHILE, holders: { type: "character", control: "any", atSourceStage: true } }],
  },
  { id: "502027:shadow:1", cardCode: "502027", lines: ["502027:A:2"], timing: "shadow", instructions: [{ verb: "DamageCard", amount: 2, target: "attacker" }] },
];

