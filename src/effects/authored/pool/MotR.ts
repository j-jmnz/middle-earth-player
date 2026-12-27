import type { Effect, PickSpec } from "../../../catalog/boundary.ts";

import { copyLine, withCopies } from "../reprint.ts";
import { RECORDS as SIDEQUESTS } from "../families/sidequests.ts";

// Records for the player cards of A Long-extended Party's Mustering of the Rohirrim (305144 to 305154), fan-made: the lines no template reads (data/cards/MotR.json). The readings are in (docs/brief.md, Mustering of the Rohirrim player card readings).
// Sentinel (305144:A:1) and Devoted (305148:A:1) are keywords; 305148:A:2 and 305149:A:1 are the generated records.

// A player who can take the first player token from Rowan: not its holder, not one a Rowan chose before.
const TOKEN_TARGET: PickSpec = { type: "player", control: "any", tokenTarget: true };
// A damaged Beorning character the actor controls (Osbera's front), and a Beorning character the actor controls (the cost of her back).
const DAMAGED_BEORNING: PickSpec = { type: "character", control: "you", trait: "Beorning", damaged: true };
const BEORNING_CHARACTER: PickSpec = { type: "character", control: "you", trait: "Beorning" };
// A ready Scout character the actor controls (Lie of the Land's cost).
const READY_SCOUT: PickSpec = { type: "character", control: "you", trait: "Scout", state: "ready" };
// A location other than the one Lie of the Land is attached to.
const OTHER_LOCATION: PickSpec = { type: "location", control: "any", notHost: true };
// A card Beorning Pony discarded that the player may add to the hand.
const DISCARDED_CARD: PickSpec = { type: "card", control: "you", from: "discard", looked: true };
// A Beorning ally in the actor's discard pile that may enter play (Birna: a unique ally already in play is no legal choice).
const BEORNING_IN_DISCARD: PickSpec = { type: "card", control: "you", from: "discard", cardType: "ally", trait: "Beorning", intoPlay: true };
// A Beorning ally the actor controls (Descendants of Beorn), and a Beorning hero of any player.
const BEORNING_ALLY: PickSpec = { type: "ally", control: "you", trait: "Beorning" };
const BEORNING_POOL: PickSpec = { type: "hero", control: "any", trait: "Beorning", poolReach: true };

const FRONT = { kind: "faceUp", side: "A" } as const;
const BACK = { kind: "faceUp", side: "B" } as const;

export const RECORDS: readonly Effect[] = withCopies([
  // 305144 Rowan: heard after the player plays an attachment onto a location (the `attached` event of a play: a move, a put into play or a Setup attach is no play, as for Brand son of Bain, 18001:A:2); the resource goes to a hero the player controls, once a round for each copy.
  {
    id: "305144:response:1",
    cardCode: "305144",
    lines: ["305144:A:2"],
    timing: "response",
    trigger: "attached",
    eventSeat: "you",
    byPlay: true,
    subject: { type: "attachment", control: "any" },
    condition: { kind: "matches", card: "other", pick: { type: "location", control: "any" } },
    limit: "oncePerRound",
    instructions: [{ verb: "Pick", pick: { type: "hero", control: "you", poolReach: true } }, { verb: "AddResources", amount: 1, to: "picked" }],
  },
  // The Quest Action is offered while a player can take the token: one who does not hold it and was never chosen by a Rowan (the seat flag lasts the rest of the game, whichever Rowan chose). The chosen player holds the token from now on and passes it at the refresh phase.
  {
    id: "305144:action:1",
    cardCode: "305144",
    lines: ["305144:A:3"],
    timing: "action",
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Quest" }, { kind: "canPick", pick: TOKEN_TARGET }] },
    instructions: [
      { verb: "Pick", pick: TOKEN_TARGET },
      { verb: "ModifyStat", stat: "tokenChosen", amount: 1, until: "endOfGame", target: "pickedSeat" },
      { verb: "SwitchActor", to: "picked" },
      { verb: "TakeFirstPlayer" },
    ],
  },
  // 305145 Osbera, side A: one less Threat for each damaged Beorning character the player controls, at most 5 (the sum is limited, each Osbera on her own). Only the side that shows is active (alep.faq-305145).
  {
    id: "305145:constant:1",
    cardCode: "305145",
    lines: ["305145:A:1"],
    timing: "constant",
    instructions: [{ verb: "ModifyStat", stat: "lessStagingThreat", amount: { count: DAMAGED_BEORNING, limit: 5 }, until: "whileSourceInPlay", target: "table", when: FRONT }],
  },
  // The Response is offered with a resource in her own pool to spend; the flip changes nothing else (alep.faq-305145).
  {
    id: "305145:response:1",
    cardCode: "305145",
    lines: ["305145:A:2"],
    timing: "response",
    trigger: "engaged",
    eventSeat: "you",
    cost: { kind: "resources", amount: 1, from: "self" },
    condition: FRONT,
    instructions: [{ verb: "FlipCard" }],
  },
  // Side B: no restricted attachment (the one she holds when she flips to this side is discarded: the triggered record below), the Tactics sphere, and the flip back as soon as no enemy is engaged with the player (the settle sweep).
  {
    id: "305145:constant:2",
    cardCode: "305145",
    lines: ["305145:B:1"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "cannotHaveRestricted", amount: 1, until: "whileSourceInPlay", when: BACK },
      { verb: "PrintedSphere", sphere: "tactics", when: BACK },
      { verb: "FlipWhenUnengaged", when: BACK },
    ],
  },
  {
    id: "305145:triggered:1",
    cardCode: "305145",
    lines: ["305145:B:1"],
    timing: "triggered",
    trigger: "flipped",
    subject: "self",
    condition: BACK,
    instructions: [{ verb: "Each", pick: { type: "attachment", control: "any", attachedTo: "source", keyword: "restricted" }, instructions: [{ verb: "Discard", target: { kind: "picked" } }] }],
  },
  // "Whenever Osbera enters play ... she starts on the side chosen by the player who controls her" (alep.faq-305145): put into play after the Setup, her controller names the side; the Setup deals her without the choice, as it changes nothing there.
  {
    id: "305145:triggered:2",
    cardCode: "305145",
    lines: ["305145:A:1", "305145:B:1"],
    timing: "triggered",
    trigger: "enteredPlay",
    subject: "self",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "front", instructions: [{ verb: "FlipCard", when: BACK }] },
          { id: "back", instructions: [{ verb: "FlipCard", when: FRONT }] },
        ],
      },
    ],
  },
  // The cost is 1 damage on a Beorning character the player controls, dealt first; the cancel then takes 2 points off the damage just dealt, which must be 2 or more (alep.faq-305145). Once a round for each copy.
  {
    id: "305145:response:2",
    cardCode: "305145",
    lines: ["305145:B:2"],
    timing: "response",
    trigger: "damageDealt",
    subject: { type: "character", control: "you" },
    condition: { kind: "all", conditions: [BACK, { kind: "dealt", min: 2 }] },
    limit: "oncePerRound",
    instructions: [{ verb: "Pick", pick: BEORNING_CHARACTER }, { verb: "DamageCard", amount: 1, target: "picked" }, { verb: "CancelDamage", amount: 2 }],
  },
  // 305146 Woodmen's Outpost: attaches to any location, one Outpost for each. After the location is explored (it is discarded with the Outpost, which hears it as Ancient Mathom does, 02056) the characters the first player controls then get +1 Attack and +1 Defense until the end of the round.
  { id: "305146:constant:1", cardCode: "305146", lines: ["305146:A:1"], timing: "constant", instructions: [{ verb: "AttachesTo", hosts: [{ type: "location", control: "any" }], limitPerHost: true }] },
  {
    id: "305146:response:1",
    cardCode: "305146",
    lines: ["305146:A:2"],
    timing: "response",
    trigger: "hostLeftPlay",
    condition: { kind: "subjectExplored" },
    instructions: [
      {
        verb: "Each",
        pick: { type: "character", control: "any", controlledBy: "firstPlayer" },
        instructions: [
          { verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfRound", target: "picked" },
          { verb: "ModifyStat", stat: "defense", amount: 1, until: "endOfRound", target: "picked" },
        ],
      },
    ],
  },
  // 305147 Lie of the Land: the cost is a ready Scout the player controls, exhausted. If the progress left the location unexplored (the attachment is still attached) the player may attach the card to another location: a move, no play.
  {
    id: "305147:action:1",
    cardCode: "305147",
    lines: ["305147:A:2"],
    timing: "action",
    condition: { kind: "canPick", pick: READY_SCOUT },
    instructions: [
      { verb: "Pick", pick: READY_SCOUT },
      { verb: "Exhaust", target: { kind: "picked" } },
      { verb: "PlaceProgressOn", amount: 1, target: "host" },
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "move", requires: { kind: "all", conditions: [{ kind: "sourceIn", zone: "play" }, { kind: "canPick", pick: OTHER_LOCATION }] }, instructions: [{ verb: "Pick", pick: OTHER_LOCATION }, { verb: "AttachSourceTo", card: "picked" }] },
          { id: "stay", instructions: [] },
        ],
      },
    ],
  },
  // 305147:A:1 "Attach to a location."
  { id: "305147:constant:1", cardCode: "305147", lines: ["305147:A:1"], timing: "constant", instructions: [{ verb: "AttachesTo", hosts: [{ type: "location", control: "any" }] }] },
  // 305148 Hunting Dogs: heard for a location explored in the staging area or as the active location that held an attachment when it was explored (the event carries how many).
  {
    id: "305148:response:1",
    cardCode: "305148",
    lines: ["305148:A:3"],
    timing: "response",
    trigger: "locationExplored",
    subject: { type: "location", control: "any" },
    // The explored location's attachments are counted when it is explored (the event's amount, read here as X): the Response is heard only when it had one.
    condition: { kind: "x", min: 1 },
    instructions: [{ verb: "Ready" }],
  },
  // 305149 Beorning Pony: heard on entering play from anywhere, with a card in the deck (a discard that moves nothing is no use). The player may then spend a Tactics resource to add one of the cards this effect discarded to the hand, only when all 5 were discarded ("Then" follows a part resolved in full: ALeP FAQ 3.207).
  {
    id: "305149:response:1",
    cardCode: "305149",
    lines: ["305149:A:2"],
    timing: "response",
    trigger: "enteredPlay",
    subject: "self",
    condition: { kind: "count", pick: { type: "card", control: "you", from: "deck" }, min: 1 },
    instructions: [
      { verb: "DiscardFromDeck", amount: 5 },
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "add", requires: { kind: "all", conditions: [{ kind: "thenResolves" }, { kind: "resources", min: 1, sphere: "tactics" }, { kind: "canPick", pick: DISCARDED_CARD }] }, instructions: [{ verb: "SpendResources", amount: 1, sphere: "tactics" }, { verb: "Pick", pick: DISCARDED_CARD }, { verb: "MoveCard", card: "picked", to: "hand", from: ["discard"] }] },
          { id: "keep", instructions: [] },
        ],
      },
    ],
  },
  // 305150 Birna: exhausting her and a Tactics resource are the costs; the ally is put into play, not played. At the end of the phase it is shuffled into its owner's deck from play or from the discard pile, and from nowhere else.
  {
    id: "305150:action:1",
    cardCode: "305150",
    lines: ["305150:A:1"],
    timing: "action",
    cost: [{ kind: "exhaustSelf" }, { kind: "resources", amount: 1, sphere: "tactics" }],
    condition: { kind: "canPick", pick: BEORNING_IN_DISCARD },
    instructions: [
      { verb: "Pick", pick: BEORNING_IN_DISCARD },
      { verb: "PutIntoPlay", card: "picked" },
      { verb: "Delay", until: "endOfPhase", subject: "picked", instructions: [{ verb: "MoveCard", card: "picked", to: "deckShuffle", from: ["play", "discard"] }] },
    ],
  },
  // 305151 Descendants of Beorn: a "when" Response, used while the ally still holds its damage; one hero (any player's) gets the resources, one for each damage token up to the ally's printed hit points. Not offered for an ally with no damage.
  {
    id: "305151:response:1",
    cardCode: "305151",
    lines: ["305151:A:1"],
    timing: "response",
    trigger: "leftPlay",
    subject: BEORNING_ALLY,
    whenFirst: true,
    cost: { kind: "playEvent" },
    condition: { kind: "all", conditions: [{ kind: "matches", card: "subject", pick: { type: "ally", control: "any", damaged: true } }, { kind: "canPick", pick: BEORNING_POOL }] },
    instructions: [{ verb: "Pick", pick: BEORNING_POOL }, { verb: "AddResources", amount: { damageUpToPrinted: "subject" }, to: "picked" }],
  },
  // 305152 Beorn's Welcome: played only with a Beorning hero of the player; attaches to any hero, one for each. Heard after a spend from the host's pool that is no payment for playing a card (costs/pay.ts); the Welcome exhausts as the cost.
  {
    id: "305152:constant:1",
    cardCode: "305152",
    lines: ["305152:A:1"],
    timing: "constant",
    instructions: [{ verb: "AttachesTo", hosts: [{ type: "hero", control: "any" }], limitPerHost: true }, { verb: "PlayOnlyIf", condition: { kind: "count", pick: { type: "hero", control: "you", trait: "Beorning" }, min: 1 } }],
  },
  { id: "305152:response:1", cardCode: "305152", lines: ["305152:A:2"], timing: "response", trigger: "heroPoolSpent", subject: "host", eventSeat: "you", cost: { kind: "exhaustSelf" }, instructions: [{ verb: "AddResources", amount: 1, to: "host" }] },
  // 305153 Subdued: the host is a damaged enemy engaged with the player who plays it, one Subdued for each enemy; the -4 stays after the damage is healed or the enemy disengages.
  {
    id: "305153:constant:1",
    cardCode: "305153",
    lines: ["305153:A:1"],
    timing: "constant",
    instructions: [{ verb: "AttachesTo", hosts: [{ type: "enemy", control: "any", damaged: true, engaged: "you" }], limitPerHost: true }],
  },
  { id: "305153:constant:2", cardCode: "305153", lines: ["305153:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "attack", amount: -4, until: "whileSourceInPlay", target: "host" }] },
  // 305154 Without My Hat: the limit is read for the shared victory display. The limit is written twice on purpose: `VictoryLimit` (the shared template line) refuses the Action's add to a display that holds a copy, and `PlayOnlyIf` bars the play itself, as None Return (10062) does. The Action's first instruction adds the event to the display, the second searches the collection (eorl/muster/collection.ts).
  copyLine("17059:A:1", "305154:A:1"),
  {
    id: "305154:constant:3",
    cardCode: "305154",
    lines: ["305154:A:1"],
    timing: "constant",
    instructions: [{ verb: "PlayOnlyIf", condition: { kind: "not", condition: { kind: "count", pick: { type: "card", control: "any", from: "victory", names: ["Without My Hat"] }, min: 1 } } }],
  },
  { id: "305154:action:1", cardCode: "305154", lines: ["305154:A:2"], timing: "action", instructions: [{ verb: "AddSourceToVictory" }, { verb: "TakeAttachmentFromCollection" }] },
], { pool: SIDEQUESTS });

export const REPLACES: readonly string[] = [];
