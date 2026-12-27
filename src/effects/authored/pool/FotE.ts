import type { Effect, PickSpec } from "../../../catalog/boundary.ts";

import { copyLine, withCopies } from "../reprint.ts";
import { RECORDS as TOS } from "./ToS.ts";

// Records for the player cards of A Long-extended Party's Fire on the Eastemnet (302038 to 302051), fan-made: the lines no template reads (data/cards/FotE.json). The readings are in docs/brief.md, Fire on the Eastemnet player card readings (the section).
// Box of Earth's and Guided by Fate's "Attach to a hero." (302043:A:2, 302051:A:1) are the generated records.

// An Eagle ally, any player's, entering a player's play area (Alagos): a hero of the player it entered goes to the Eagle's controller's pick.
const EAGLE_ALLY = { type: "ally", control: "any", trait: "Eagle" } as const;
// A hero of the player the answered event happened to (302038:A:2).
const EVENT_SEAT_POOL = { type: "hero", control: "any", controlledBy: "eventSeat", poolReach: true } as const;
// A hero with the trait Eagle or Noble, printed or gained (302040:A:2).
const EAGLE_OR_NOBLE_HERO: PickSpec = { type: "hero", control: "you", traits: ["Eagle", "Noble"] };
// An Eagle ally the player owns, under any player's control (Breath of Arda, Golden Crown).
const OWNED_EAGLE = { type: "ally", control: "any", trait: "Eagle", owned: true } as const;
// An Eagle ally in the actor's hand (Faunith).
const EAGLE_IN_HAND = { type: "card", control: "you", from: "hand", cardType: "ally", trait: "Eagle" } as const;
// An enemy in the staging area that a player card effect can reach (Faunith).
const STAGED_ENEMY = { type: "enemy", control: "any", stagingOnly: true, affectable: true } as const;
// A ready ally the player controls that may commit to the quest: Faunith's ally enters ready, and an exhausted one can do neither.
const READY_CAN_QUEST = { type: "ally", control: "any", state: "ready", committed: false, canQuest: true } as const;
// A ready ally in play, so it can be exhausted (Faunith's damage option asks nothing of questing).
const READY_ALLY = { type: "ally", control: "any", state: "ready" } as const;
// A damaged character the player controls (Roving Herbmaster).
const DAMAGED_CHARACTER = { type: "character", control: "you", damaged: true } as const;
// A Creature ally in the actor's deck (Grip, Fang, Wolf).
const CREATURE_IN_DECK = { type: "card", control: "you", from: "deck", cardType: "ally", trait: "Creature" } as const;
// A location any player's effect can reach (Box of Earth).
const REACHABLE_LOCATION = { type: "location", control: "any", affectable: true } as const;
// The three dogs print one line and one Response each (Grip, Fang, Wolf).
const DOGS = [["302045"], ["302046"], ["302047"]] as const;

export const RECORDS: readonly Effect[] = withCopies([
  // "Cannot have restricted attachments." (Alagos, Faunith, Veteran Eagle, Chieftain of the Skies; rr.restricted, rr.cannot).
  copyLine("143003:A:1", "302038:A:1"),
  copyLine("143003:A:1", "302039:A:1"),
  copyLine("143003:A:1", "302041:A:1"),
  copyLine("143003:A:1", "302042:A:2"),
  // 302038 Alagos: heard when an Eagle ally enters any player's play area, by entering play or by a change of control (the words are "play area", docs/brief.md); Alagos's controller picks a hero of that player, whose pool gains the resource. Once per round for the card (rr.limits).
  {
    id: "302038:response:1",
    cardCode: "302038",
    lines: ["302038:A:2"],
    timing: "response",
    trigger: "enteredPlayArea",
    subject: EAGLE_ALLY,
    limit: "oncePerRound",
    instructions: [{ verb: "Pick", pick: EVENT_SEAT_POOL }, { verb: "AddResources", amount: 1, to: "picked" }],
  },
  // 302039 Faunith: the Eagle ally is played (paid for, with its resource match), then its controller may exhaust it to commit it or to deal 1 damage to an enemy in the staging area (rr.then, rr.cost). An ally that cannot be exhausted, or cannot commit (commit option) or aim (damage option), is left alone: the damage option does not ask that the ally can quest.
  {
    id: "302039:action:1",
    cardCode: "302039",
    lines: ["302039:A:2"],
    timing: "action",
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Quest" }, { kind: "canPick", pick: { ...EAGLE_IN_HAND, playable: true } }] },
    instructions: [
      { verb: "PlayFromHand", pick: EAGLE_IN_HAND },
      {
        verb: "Choose",
        who: "actor",
        options: [
          {
            id: "commit",
            requires: { kind: "all", conditions: [{ kind: "thenResolves" }, { kind: "matches", card: "picked", pick: READY_CAN_QUEST, inPlay: true }] },
            instructions: [{ verb: "Exhaust", target: { kind: "picked" } }, { verb: "CommitToQuest", target: "picked" }],
          },
          {
            id: "damage",
            requires: { kind: "all", conditions: [{ kind: "thenResolves" }, { kind: "matches", card: "picked", pick: READY_ALLY, inPlay: true }, { kind: "canPick", pick: STAGED_ENEMY }] },
            instructions: [{ verb: "Exhaust", target: { kind: "picked" } }, { verb: "Pick", pick: STAGED_ENEMY }, { verb: "DamageCard", amount: 1 }],
          },
          { id: "decline", instructions: [] },
        ],
      },
    ],
  },
  // 302040 Messenger of Manwë: it cannot be declared as a defender, and holds no Restricted attachment.
  {
    id: "302040:constant:1",
    cardCode: "302040",
    lines: ["302040:A:1"],
    timing: "constant",
    instructions: [{ verb: "ModifyStat", stat: "cannotDefend", amount: 1, until: "whileSourceInPlay" }, { verb: "ModifyStat", stat: "cannotHaveRestricted", amount: 1, until: "whileSourceInPlay" }],
  },
  // Its controller picks an Eagle or Noble hero they control: a lasting +1 Willpower on that card (rr.lasting-effects). Heard on a change of control too: the new controller's play area is entered (docs/brief.md).
  {
    id: "302040:response:1",
    cardCode: "302040",
    lines: ["302040:A:2"],
    timing: "response",
    trigger: "enteredPlayArea",
    subject: "self",
    condition: { kind: "canPick", pick: EAGLE_OR_NOBLE_HERO },
    instructions: [{ verb: "Pick", pick: EAGLE_OR_NOBLE_HERO }, { verb: "ModifyStat", stat: "willpower", amount: 1, until: "endOfRound", target: "picked" }],
  },
  // Control passes to another player once it is committed; it stays committed and exhausted there (docs/brief.md). No other player, no Response.
  {
    id: "302040:response:2",
    cardCode: "302040",
    lines: ["302040:A:3"],
    timing: "response",
    trigger: "committed",
    subject: "self",
    condition: { kind: "otherPlayer" },
    instructions: [{ verb: "Pick", pick: { type: "player", control: "other" } }, { verb: "ChangeControl", to: "picked" }],
  },
  // 302041 Veteran Eagle: each copy in play now, the one that just entered included, gets the three bonuses until the end of the round; a copy that enters later does not.
  {
    id: "302041:response:1",
    cardCode: "302041",
    lines: ["302041:A:2"],
    timing: "response",
    trigger: "enteredPlayArea",
    subject: "self",
    instructions: (["willpower", "attack", "defense"] as const).map((stat) => ({ verb: "ModifyStat" as const, stat, amount: 1, until: "endOfRound" as const, holders: { type: "ally" as const, control: "you" as const, names: ["Veteran Eagle"] } })),
  },
  // 302042 Chieftain of the Skies: Devoted is the keyword; the Response readies an ally its controller has, itself included, and is offered only while one is exhausted.
  {
    id: "302042:response:1",
    cardCode: "302042",
    lines: ["302042:A:3"],
    timing: "response",
    trigger: "enteredPlayArea",
    subject: "self",
    condition: { kind: "canPick", pick: { type: "ally", control: "you", state: "exhausted" } },
    instructions: [{ verb: "Pick", pick: { type: "ally", control: "you", state: "exhausted" } }, { verb: "Ready", target: "picked" }],
  },
  // 302043 Box of Earth: the play restriction holds as it is played (rr.play-restrictions-and-permissions).
  { id: "302043:constant:2", cardCode: "302043", lines: ["302043:A:1"], timing: "constant", instructions: [{ verb: "PlayOnlyIf", condition: { kind: "count", pick: { type: "hero", control: "you", traits: ["Noldor", "Silvan"] }, min: 1 } }] },
  // The exhaust is the cost; one progress and the Forest trait are two parts of one effect (rr.effects), the trait lasting to the end of the round.
  {
    id: "302043:action:1",
    cardCode: "302043",
    lines: ["302043:A:3"],
    timing: "action",
    cost: { kind: "exhaustSelf" },
    condition: { kind: "canPick", pick: REACHABLE_LOCATION },
    instructions: [{ verb: "Pick", pick: REACHABLE_LOCATION }, { verb: "PlaceProgressOn", amount: 1, target: "picked" }, { verb: "GrantTraitUntil", trait: "Forest", until: "endOfRound" }],
  },
  // 302044 Roving Herbmaster: after any player's threat goes down, heal 1 damage from a damaged character its controller has; then they may give control of the ally to another player. Once per round for the card, whoever controls it (rr.limits).
  {
    id: "302044:response:1",
    cardCode: "302044",
    lines: ["302044:A:1"],
    timing: "response",
    trigger: "threatLowered",
    limit: "oncePerRound",
    condition: { kind: "canPick", pick: DAMAGED_CHARACTER },
    instructions: [
      { verb: "Pick", pick: DAMAGED_CHARACTER },
      { verb: "Heal", amount: 1, target: "picked" },
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "give", requires: { kind: "all", conditions: [{ kind: "thenResolves" }, { kind: "otherPlayer" }] }, instructions: [{ verb: "Pick", pick: { type: "player", control: "other" } }, { verb: "ChangeControl", card: "self", to: "picked" }] },
          { id: "keep", instructions: [] },
        ],
      },
    ],
  },
  // 302045 to 302047 Grip, Fang, Wolf: each enemy in play (staged or engaged) gets +1 engagement cost, and the dog holds no attachment; "Limit 1 per deck" is the deck rule.
  ...DOGS.flatMap(([code]): Effect[] => [
    {
      id: `${code}:constant:1`,
      cardCode: code,
      lines: [`${code}:A:1`],
      timing: "constant",
      instructions: [
        { verb: "DeckLimit", copies: 1 },
        { verb: "ModifyStat", stat: "cannotHaveAttachments", amount: 1, until: "whileSourceInPlay", target: "self" },
        { verb: "ModifyStat", stat: "engagementCost", amount: 1, until: "whileSourceInPlay", target: "enemies" },
      ],
    },
    // "After ~ enters play" (played or put into play, not a change of control): the search is offered with no Creature ally in the deck, and the deck is shuffled (docs/brief.md); the ally found needs no resource match until the end of the phase.
    {
      id: `${code}:response:1`,
      cardCode: code,
      lines: [`${code}:A:2`],
      timing: "response",
      trigger: "enteredPlay",
      subject: "self",
      instructions: [
        { verb: "Pick", pick: CREATURE_IN_DECK, when: { kind: "canPick", pick: CREATURE_IN_DECK } },
        { verb: "MovePicked", to: "hand", when: { kind: "canPick", pick: CREATURE_IN_DECK } },
        { verb: "GrantNoResourceMatch", until: "endOfPhase", when: { kind: "thenResolves" } },
        { verb: "ShuffleDeck" },
      ],
    },
  ]),
  // 302048 Hidden Roosts: "When" an Eagle ally leaves play, its controller reduces their threat by its printed cost (as far as the dial allows), and with a printed cost of 2 or less also draws 1 card (the draw does not depend on the reduction, rr.then).
  {
    id: "302048:response:1",
    cardCode: "302048",
    lines: ["302048:A:1"],
    timing: "response",
    trigger: "leftPlay",
    subject: EAGLE_ALLY,
    whenFirst: true,
    cost: { kind: "playEvent" },
    instructions: [
      { verb: "LowerThreat", amount: { stat: "cost", of: "subject", printed: true }, who: "eventSeat" },
      { verb: "Draw", amount: 1, who: "eventSeat", when: { kind: "matches", card: "subject", pick: { type: "card", control: "any", maxCost: 2 } } },
    ],
  },
  // 302049 Breath of Arda: X is what the player paid (as Men of the West, 06083): X Eagle allies the actor owns return to the hand and enter play at once under a player the actor chooses, one at a time (rr.play-and-put-into-play); the event is then removed from the game.
  // X is offered from 0 up to the Eagle allies the player owns in play (docs/brief.md, Fire on the Eastemnet player card readings): a higher X could return no more, so "then" never meets a short return.
  { id: "302049:constant:1", cardCode: "302049", lines: ["302049:A:1"], timing: "constant", instructions: [{ verb: "MaxX", amount: { count: OWNED_EAGLE } }] },
  {
    id: "302049:action:1",
    cardCode: "302049",
    lines: ["302049:A:1"],
    timing: "action",
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Encounter" }, { kind: "canPick", pick: OWNED_EAGLE }] },
    instructions: [
      {
        verb: "Repeat",
        times: { x: true },
        instructions: [
          { verb: "Pick", pick: { ...OWNED_EAGLE, different: true } },
          { verb: "ReturnToHand", target: "picked" },
          { verb: "PutIntoPlay", card: "picked", who: "choose" },
        ],
      },
      { verb: "MoveCard", card: "self", to: "removed" },
    ],
  },
  // 302050 Golden Crown: attaches to an Eagle hero (any player's) and gives it the trait Noble while attached.
  {
    id: "302050:constant:1",
    cardCode: "302050",
    lines: ["302050:A:1"],
    timing: "constant",
    instructions: [{ verb: "AttachesTo", host: { kind: "hero" }, hosts: [{ type: "hero", control: "any", trait: "Eagle" }] }, { verb: "GrantTrait", trait: "Noble" }],
  },
  // Exhausting the Crown is the cost. The first option discards the ally from play (the cost of its resource), the second gives control of it to a player other than the one who controls it now (none in solo).
  {
    id: "302050:action:1",
    cardCode: "302050",
    lines: ["302050:A:2"],
    timing: "action",
    cost: { kind: "exhaustSelf" },
    condition: { kind: "canPick", pick: OWNED_EAGLE },
    instructions: [
      { verb: "Pick", pick: OWNED_EAGLE },
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "discard", instructions: [{ verb: "Discard", target: { kind: "picked" } }, { verb: "AddResources", amount: 1, to: "host", when: { kind: "thenResolves" } }] },
          {
            id: "give",
            requires: { kind: "otherPlayer" },
            instructions: [{ verb: "Pick", pick: { type: "player", control: "any", notControllerOfPicked: true } }, { verb: "ChangeControl", card: "picked", to: "picked" }],
          },
        ],
      },
    ],
  },
  // 302051 Guided by Fate: while it is in play its controller shuffles a set-aside card with the encounter keyword into the top 5 cards of the encounter deck (eorl/fote.ts, read where such a card is shuffled in); the Action does the same for the top card of the discard pile.
  { id: "302051:constant:2", cardCode: "302051", lines: ["302051:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "shufflesIntoTop", amount: 5, until: "whileSourceInPlay", target: "self" }] },
  {
    id: "302051:action:1",
    cardCode: "302051",
    lines: ["302051:A:3"],
    timing: "action",
    cost: [{ kind: "exhaustSelf" }, { kind: "raiseThreat", amount: 1 }],
    condition: { kind: "all", conditions: [{ kind: "encounterDeckHas", min: 5 }, { kind: "encounterHas", piles: "discard" }] },
    instructions: [{ verb: "ShuffleDiscardIntoTop", top: 5 }],
  },
], { pool: TOS });

export const REPLACES: readonly string[] = [];
