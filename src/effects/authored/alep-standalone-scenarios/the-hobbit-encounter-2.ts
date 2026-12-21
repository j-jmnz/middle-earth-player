import type { Condition, Effect, PickSpec } from "../../../catalog/boundary.ts";
import { BILBO_HERO, IN_STAGING, MY_READY_CHARACTER, WHILE, boonsAtLeast, eachPlayer } from "./the-hobbit-shared.ts";

// The encounter cards of the stages 4 to 6 of The Hobbit (503049 to 503068; docs/scenarios/alep-standalone-scenarios/alep-the-hobbit.md, Readings): the spiders and their poison, Smaug, the Army objectives and Bolg.
const RESOLUTION = { timing: "resolution" } as const;
const B_AT_LEAST_6 = boonsAtLeast(6);
const B_AT_LEAST_10 = boonsAtLeast(10);
const STAGING_AND_B6: Condition = { kind: "all", conditions: [IN_STAGING, B_AT_LEAST_6] };
const POISONED: PickSpec = { type: "character", control: "any", hobbit: "poisoned" };
const FIRST_CHARACTER: PickSpec = { type: "character", control: "any", who: "firstPlayer" };
// Exactly this many players (1 to 4).
const AT_PLAYERS = (players: number): Condition => ({ kind: "count", pick: { type: "player", control: "any" }, min: players, max: players });
const BILBO_NO_STONE: PickSpec = { ...BILBO_HERO, hasAttachment: { names: ["Stone from Above"], none: true } };
const NO_STONE: Condition = { kind: "canPick", pick: BILBO_NO_STONE };
const ARMY_ENEMY: PickSpec = { type: "enemy", control: "any", trait: "Army", staging: true };
const ATTACHMENT_OF_MINE: PickSpec = { type: "attachment", control: "you" };
const TRAIT_CHARACTERS = (trait: string): PickSpec => ({ type: "character", control: "any", trait, other: true });
const ALL_ARMY_STAT = (trait: string): Effect["instructions"] => [
  { verb: "ModifyStat", stat: "attack", amount: 1, ...WHILE, holders: TRAIT_CHARACTERS(trait) },
  { verb: "ModifyStat", stat: "defense", amount: 1, ...WHILE, holders: TRAIT_CHARACTERS(trait) },
];
// "The first player chooses a player to take control": the first player picks the player, who takes control of the objective.
const TAKE_CONTROL = [{ verb: "Pick", pick: { type: "player", control: "any", who: "firstPlayer" } }, { verb: "SwitchActor", to: "picked" }, { verb: "TakeControl", who: "actor" }] as const;

export const STAGE_FOUR_RECORDS: readonly Effect[] = [
  // 503049 Spider-venom (Plight): 2 resources, or 1 Baggins resource, discard poison tokens from a character; Resolution: each player raises their threat by 2 for each enemy engaged with them.
  { id: "503049:action:1", cardCode: "503049", lines: ["503049:A:1"], timing: "action", condition: { kind: "canPick", pick: POISONED }, cost: { kind: "resources", amount: 2 }, instructions: [{ verb: "Pick", pick: POISONED }, { verb: "RemovePoison", amount: 1 }] },
  { id: "503049:action:2", cardCode: "503049", lines: ["503049:A:2"], timing: "action", condition: { kind: "canPick", pick: POISONED }, cost: { kind: "resources", amount: 1, sphere: "baggins" }, instructions: [{ verb: "Pick", pick: POISONED }, { verb: "RemovePoison", amount: 2 }] },
  { id: "503049:resolution:1", cardCode: "503049", lines: ["503049:A:3"], ...RESOLUTION, instructions: [eachPlayer([{ verb: "RaiseThreat", amount: { count: { type: "enemy", control: "any", engaged: "you" }, times: 2 }, who: "actor" }])] },
  // 503050 Old Fat Spider: +2 Attack while He that Walks Unseen is in play; only a character with a poison token defends against it (the family's combat.defense hook).
  { id: "503050:constant:1", cardCode: "503050", lines: ["503050:A:1"], timing: "constant", condition: { kind: "inPlay", code: "503012", is: true }, instructions: [{ verb: "ModifyStat", stat: "attack", amount: 2, ...WHILE, target: "self" }] },
  { id: "503050:constant:2", cardCode: "503050", lines: ["503050:A:2"], timing: "constant", instructions: [] },
  // 503051 Lazy Lob: the first player chooses a questing character and puts 1 poison token on it, and with B at 6 or more distributes 2 more among the characters in play. Shadow: 1 poison token on the defending character.
  {
    id: "503051:whenRevealed:1",
    cardCode: "503051",
    lines: ["503051:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "Pick", pick: { type: "character", control: "any", committed: true, who: "firstPlayer" } },
      { verb: "PlacePoison" },
      { verb: "Pick", pick: FIRST_CHARACTER, when: B_AT_LEAST_6 },
      { verb: "PlacePoison", when: B_AT_LEAST_6 },
      { verb: "Pick", pick: FIRST_CHARACTER, when: B_AT_LEAST_6 },
      { verb: "PlacePoison", when: B_AT_LEAST_6 },
    ],
  },
  { id: "503051:shadow:1", cardCode: "503051", lines: ["503051:A:2"], timing: "shadow", instructions: [{ verb: "PlacePoison", target: "defender" }] },
  // 503052 Crazy Cob (alep.errata.503052): when any player controls a ready character it attacks at once the ready character with the most poison tokens, which must be declared as the defender and exhausted.
  {
    id: "503052:whenRevealed:1",
    cardCode: "503052",
    lines: ["503052:A:1"],
    timing: "whenRevealed",
    condition: { kind: "count", pick: { type: "character", control: "any", state: "ready" }, min: 1 },
    instructions: [{ verb: "Pick", pick: { type: "character", control: "any", state: "ready", hobbit: "mostPoisoned", who: "firstPlayer" } }, { verb: "AttackPickedCharacter" }],
  },
  // 503053 Dark Dense Cobwebs: in the staging area, players cannot exhaust attachments and, with B at 6 or more, the text of each player attachment in play is blank; Resolution: each player discards an attachment they control.
  { id: "503053:constant:1", cardCode: "503053", lines: ["503053:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "cannotExhaust", amount: 1, ...WHILE, holders: { type: "attachment", control: "any" } }] },
  { id: "503053:constant:2", cardCode: "503053", lines: ["503053:A:2"], timing: "constant", condition: STAGING_AND_B6, instructions: [{ verb: "ModifyStat", stat: "blankText", amount: 1, ...WHILE, holders: { type: "attachment", control: "any" } }] },
  { id: "503053:resolution:1", cardCode: "503053", lines: ["503053:A:3"], ...RESOLUTION, instructions: [eachPlayer([{ verb: "Pick", pick: ATTACHMENT_OF_MINE }, { verb: "Discard", target: { kind: "picked" } }])] },
  // 503054 Enchanted Stream: in the staging area, no draw from a player card effect and, with B at 6 or more, no draw cards step; Resolution: each player discards a random card from their hand.
  { id: "503054:constant:1", cardCode: "503054", lines: ["503054:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "cannotDrawByPlayerCard", amount: 1, ...WHILE, target: "table" }] },
  { id: "503054:constant:2", cardCode: "503054", lines: ["503054:A:2"], timing: "constant", condition: STAGING_AND_B6, instructions: [{ verb: "ModifyStat", stat: "skipDraw", amount: 1, ...WHILE, target: "table" }] },
  { id: "503054:resolution:1", cardCode: "503054", lines: ["503054:A:3"], ...RESOLUTION, instructions: [{ verb: "DiscardRandomFromHand", amount: 1, who: "eachSeat" }] },
  // 503055 Merrymaking Elves: each player shuffles their hand into their deck and draws as many cards less 1; the first time it is revealed in a phase, it is shuffled into the encounter deck and an encounter card is revealed.
  {
    id: "503055:whenRevealed:1",
    cardCode: "503055",
    lines: ["503055:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "NoteMerrymaking" },
      eachPlayer([{ verb: "ShuffleHandIntoDeck" }, { verb: "Draw", amount: { x: true, plus: -1 } }]),
      { verb: "MoveEncounterCard", card: "self", to: "shuffle", when: { kind: "hobbit", is: "firstMerry" } },
      { verb: "RevealEncounter", when: { kind: "hobbit", is: "firstMerry" } },
    ],
  },
  // 503056 Caught in Webs: the first player chooses a hero, which leaves the quest and takes 1 poison token; when no hero was removed from the quest, the card gains surge.
  {
    id: "503056:whenRevealed:1",
    cardCode: "503056",
    lines: ["503056:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "Pick", pick: { type: "hero", control: "any", who: "firstPlayer" } },
      { verb: "GainSurge", when: { kind: "not", condition: { kind: "matches", card: "picked", pick: { type: "hero", control: "any", committed: true } } } },
      { verb: "RemoveFromQuest" },
      { verb: "PlacePoison" },
    ],
  },
];

export const STAGE_FIVE_SIX_RECORDS: readonly Effect[] = [
  // 503057 Smaug the Wealthy: once for each ready Title boon, the first player exhausts one and chooses a player, who names a card type and discards the top card of their deck after a shuffle: a match puts 1 resource on Smaug, a miss costs 1 damage to Bilbo or Doomed 1.
  // Then the Resolution effect of the main quest triggers.
  {
    id: "503057:whenRevealed:1",
    cardCode: "503057",
    lines: ["503057:A:1"],
    timing: "whenRevealed",
    instructions: [
      {
        verb: "Repeat",
        times: { count: { type: "card", control: "any", trait: "Title", state: "ready", hobbit: "inBoons" } },
        instructions: [
          { verb: "Pick", pick: { type: "card", control: "any", trait: "Title", state: "ready", hobbit: "inBoons", who: "firstPlayer" } },
          { verb: "Exhaust", target: { kind: "picked" } },
          { verb: "Pick", pick: { type: "player", control: "any", who: "firstPlayer" } },
          { verb: "SwitchActor", to: "picked" },
          { verb: "NameCardType" },
          { verb: "ShuffleDeck" },
          { verb: "DiscardTopMatching" },
          { verb: "PlaceResourceTokens", amount: 1, on: "self", when: { kind: "hobbit", is: "typeMatched" } },
          {
            verb: "Choose",
            who: "actor",
            options: [
              { id: "matched", requires: { kind: "hobbit", is: "typeMatched" }, instructions: [] },
              { id: "damage", requires: { kind: "not", condition: { kind: "hobbit", is: "typeMatched" } }, instructions: [{ verb: "Pick", pick: BILBO_HERO }, { verb: "DamageCard", amount: 1, target: "picked" }] },
              { id: "doomed", requires: { kind: "not", condition: { kind: "hobbit", is: "typeMatched" } }, instructions: [{ verb: "Doomed", amount: 1 }] },
            ],
          },
        ],
      },
      { verb: "TriggerResolution", scope: "mainQuest" },
    ],
  },
  // 503058 Men of the Lake, 503059 Elves of Mirkwood, 503060 Dwarves of Dáin, 503061 Beorn: Army objective allies; the first player chooses the player who controls each when it is revealed.
  { id: "503058:constant:1", cardCode: "503058", lines: ["503058:A:2"], timing: "constant", instructions: [...ALL_ARMY_STAT("Esgaroth"), ...ALL_ARMY_STAT("Dale")] },
  { id: "503058:whenRevealed:1", cardCode: "503058", lines: ["503058:A:3"], timing: "whenRevealed", instructions: [...TAKE_CONTROL] },
  ...[1, 2, 3, 4].map((players): Effect => ({
    id: `503058:action:${players}`,
    cardCode: "503058",
    lines: ["503058:A:4"],
    timing: "action",
    // "Limit 1 Per Player times per round": the controller readies it as many times a round as there are players.
    limit: (["oncePerRound", "twicePerRound", "thricePerRound", "fourPerRound"] as const)[players - 1] ?? "oncePerRound",
    condition: AT_PLAYERS(players),
    instructions: [{ verb: "Ready", target: "self" }],
  })),
  { id: "503059:constant:1", cardCode: "503059", lines: ["503059:A:2"], timing: "constant", instructions: ALL_ARMY_STAT("Silvan") },
  { id: "503059:whenRevealed:1", cardCode: "503059", lines: ["503059:A:3"], timing: "whenRevealed", instructions: [...TAKE_CONTROL, { verb: "LowerThreat", amount: 2, who: "actor" }] },
  { id: "503060:constant:1", cardCode: "503060", lines: ["503060:A:2"], timing: "constant", instructions: ALL_ARMY_STAT("Dwarf") },
  { id: "503060:whenRevealed:1", cardCode: "503060", lines: ["503060:A:3"], timing: "whenRevealed", instructions: [...TAKE_CONTROL, { verb: "Pick", pick: { type: "hero", control: "you" } }, { verb: "AddResources", amount: 1, to: "picked" }] },
  { id: "503061:whenRevealed:1", cardCode: "503061", lines: ["503061:A:3"], timing: "whenRevealed", instructions: [...TAKE_CONTROL] },
  // 503062 Giant-sized Wrath: any player removes it from the game to ready a character, which gets +1 Attack for each damage token on it until the end of the round.
  {
    id: "503062:action:1",
    cardCode: "503062",
    lines: ["503062:A:1"],
    timing: "action",
    instructions: [{ verb: "RemoveFromGame", self: true }, { verb: "Pick", pick: { type: "character", control: "any" } }, { verb: "Ready", target: "picked" }, { verb: "ModifyStat", stat: "attackPerDamage", amount: 1, until: "endOfRound", target: "picked" }],
  },
  // 503063 Great Eagles: after it enters play, 2 damage to each Army enemy; the first player chooses the player who controls it.
  { id: "503063:response:1", cardCode: "503063", lines: ["503063:A:1"], timing: "response", trigger: "enteredPlay", subject: "self", instructions: [{ verb: "DamageEach", amount: 2, pick: ARMY_ENEMY }, ...TAKE_CONTROL] },
  // 503064 Goblins from the Mountains: after it attacks, you discard a random card from your hand, 2 with B at 10 or more. Shadow: exhaust a character you control.
  {
    id: "503064:forced:1",
    cardCode: "503064",
    lines: ["503064:A:1"],
    timing: "forced",
    trigger: "attackResolved",
    subject: "self",
    instructions: [{ verb: "DiscardRandomFromHand", amount: 1 }, { verb: "DiscardRandomFromHand", amount: 1, when: B_AT_LEAST_10 }],
  },
  { id: "503064:shadow:1", cardCode: "503064", lines: ["503064:A:2"], timing: "shadow", instructions: [{ verb: "Pick", pick: MY_READY_CHARACTER }, { verb: "Exhaust", target: { kind: "picked" } }] },
  // 503065 Wild Wolves: after it attacks, raise your threat by 2, or by 4 with B at 10 or more. Shadow: discard an attachment you control.
  {
    id: "503065:forced:1",
    cardCode: "503065",
    lines: ["503065:A:1"],
    timing: "forced",
    trigger: "attackResolved",
    subject: "self",
    instructions: [{ verb: "RaiseThreat", amount: 2, who: "actor", when: { kind: "not", condition: B_AT_LEAST_10 } }, { verb: "RaiseThreat", amount: 4, who: "actor", when: B_AT_LEAST_10 }],
  },
  { id: "503065:shadow:1", cardCode: "503065", lines: ["503065:A:2"], timing: "shadow", instructions: [{ verb: "Pick", pick: ATTACHMENT_OF_MINE }, { verb: "Discard", target: { kind: "picked" } }] },
  // 503066 Stone from Above: 1 damage to the defending character; unless a copy is on Bilbo, he exhausts and the card attaches to him as a Condition (Bilbo cannot ready or trigger his Action).
  {
    id: "503066:shadow:1",
    cardCode: "503066",
    lines: ["503066:A:1"],
    timing: "shadow",
    instructions: [
      { verb: "DamageCard", amount: 1, target: "defender" },
      { verb: "Pick", pick: BILBO_NO_STONE, when: NO_STONE },
      { verb: "Exhaust", target: { kind: "picked" }, when: NO_STONE },
      { verb: "AttachSelfToPicked", when: NO_STONE },
    ],
  },
  // The text of the Condition: the attached hero cannot ready or trigger his Action.
  {
    id: "503066:constant:1",
    cardCode: "503066",
    lines: ["503066:A:1"],
    timing: "constant",
    condition: { kind: "sourceIn", zone: "attached" },
    instructions: [{ verb: "ModifyStat", stat: "cannotReady", amount: 1, ...WHILE, target: "host" }, { verb: "ModifyStat", stat: "cannotTriggerEffects", amount: 1, ...WHILE, target: "host" }],
  },
  // 503067 Swarms of Bats: raise your threat by 2, or each enemy engaged with you gets +1 Attack until the end of the phase.
  {
    id: "503067:shadow:1",
    cardCode: "503067",
    lines: ["503067:A:1"],
    timing: "shadow",
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "threat", instructions: [{ verb: "RaiseThreat", amount: 2, who: "actor" }] }, { id: "attack", instructions: [{ verb: "Each", pick: { type: "enemy", control: "any", engaged: "you" }, instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfPhase", target: "picked" }] }] }] }],
  },
  // 503068 Bolg: X is 6 Per Player hit points; indestructible while an Army enemy is in play; in the combat phase each player with no Army enemy engaged is considered engaged with him; after he attacks you, B damage among your characters.
  { id: "503068:constant:1", cardCode: "503068", lines: ["503068:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "hitPoints", amount: { players: true, times: 6 }, ...WHILE, target: "self" }] },
  { id: "503068:constant:2", cardCode: "503068", lines: ["503068:A:2"], timing: "constant", condition: { kind: "enemyInPlay", trait: "Army", is: true }, instructions: [{ verb: "ModifyStat", stat: "indestructible", amount: 1, ...WHILE, target: "self" }] },
  { id: "503068:forced:2", cardCode: "503068", lines: ["503068:A:3"], timing: "forced", trigger: "beginningOfPhase", condition: { kind: "phase", is: "Combat" }, instructions: [{ verb: "NoteBolgSeats" }, { verb: "ModifyStat", stat: "engagedWithUnarmied", amount: 1, until: "endOfPhase", target: "self" }] },
  { id: "503068:forced:1", cardCode: "503068", lines: ["503068:A:4"], timing: "forced", trigger: "attackResolved", subject: "self", instructions: [{ verb: "AssignDamage", amount: { hobbitBoons: true }, pick: { type: "character", control: "you" } }] },
];
