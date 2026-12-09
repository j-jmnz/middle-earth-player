import type { Effect, PickSpec } from "../../../catalog/boundary.ts";

import { withCopies } from "../reprint.ts";
import { RECORDS as TLOS } from "./TLoS.ts";

// Records for the player cards of A Long-extended Party's The Gap of Rohan (303071 to 303083), fan-made: the lines no template reads (data/cards/TGoR.json). The readings are in docs/brief.md, The Gap of Rohan player card readings (the section).
// Half-pint's, Pint's and Gift of Foresight's "Attach to a ..." lines (303076:A:1, 303078:A:2) are the generated records.

// A Bree or Hobbit character, any player's (Nob's host, Bree Pony's host).
const BREE_OR_HOBBIT: PickSpec = { type: "character", control: "any", traits: ["Bree", "Hobbit"] };
// A Bree character in play, any player's (Nob's ready).
const BREE_CHARACTER: PickSpec = { type: "character", control: "any", trait: "Bree" };
// An Item attachment (Nob's discount, and the card he draws).
const ITEM_ATTACHMENT: PickSpec = { type: "attachment", control: "you", trait: "Item" };
// A card with the trait Mount or the trait Pony in the actor's deck (Bob).
const MOUNT_OR_PONY_IN_DECK: PickSpec = { type: "card", control: "you", from: "deck", traits: ["Mount", "Pony"] };
// An Item attachment in the actor's discard pile (Half-pint; Half-pint itself, discarded as the cost, is one).
const ITEM_IN_DISCARD: PickSpec = { type: "card", control: "you", from: "discard", cardType: "attachment", trait: "Item" };
// The attached hero holds damage (Pint's two Actions).
const HOST_DAMAGED = { kind: "matches", card: "host", pick: { type: "hero", control: "any", damaged: true } } as const;
// The attached card is a character (Bree Pony's hit point, Half-pint's heal: "attached character").
const HOST_IS_CHARACTER = { kind: "matches", card: "host", pick: { type: "character", control: "any" } } as const;
// The hero an attack damaged is a hero in play with a resource in its pool (A Stout Heart).
const OTHER_CAN_SPEND: PickSpec = { type: "hero", control: "any", hasResources: true };

export const RECORDS: readonly Effect[] = withCopies([
  // 303071 Barliman Butterbur: the combat damage of an undefended attack placed on him (the trigger `undefendedDamaged`, eorl/bree/undefended.ts) (docs/brief.md, The Gap of Rohan player card readings). Damage reduced to 0 is none taken, and a destroyed hero is out of play: the Response is not offered (an event about the card itself is heard from any zone, so the record asks that it is in play).
  { id: "303071:response:1", cardCode: "303071", lines: ["303071:A:1"], timing: "response", trigger: "undefendedDamaged", subject: "self", condition: { kind: "sourceIn", zone: "play" }, instructions: [{ verb: "Draw", amount: 1 }] },
  // 303072 Nob: the reduction is read where the attachment's cost is set (eorl/bree/discount.ts).
  { id: "303072:constant:1", cardCode: "303072", lines: ["303072:A:1"], timing: "constant", instructions: [{ verb: "ReduceFirstOnOtherHost", pick: ITEM_ATTACHMENT, host: BREE_OR_HOBBIT, amount: 1 }] },
  // Exhausting Nob is the cost. The card drawn is the card picked: an Item attachment lets the actor choose any Bree character in play (any player's, Nob's own card too) and ready it; any other card ends the effect.
  {
    id: "303072:action:1",
    cardCode: "303072",
    lines: ["303072:A:2"],
    timing: "action",
    limit: "oncePerRound",
    cost: { kind: "exhaustSelf" },
    instructions: [
      { verb: "DrawAndPick" },
      { verb: "Pick", pick: BREE_CHARACTER, when: { kind: "matches", card: "picked", pick: { type: "attachment", control: "you", trait: "Item" } } },
      { verb: "Ready", target: "picked", when: { kind: "matches", card: "picked", pick: BREE_CHARACTER, inPlay: true } },
    ],
  },
  // 303073 Harry Goatleaf: "combat damage just dealt" to a hero its controller controls: the damage of an attack, defended or not (the event's other card is the attacking enemy). One use for each hero each round: the hero holds
  // `goatleafCover` until the end of the round, and a hero that holds it is not offered.
  {
    id: "303073:response:1",
    cardCode: "303073",
    lines: ["303073:A:1"],
    timing: "response",
    trigger: "damageDealt",
    subject: { type: "hero", control: "you", lacksFlag: "goatleafCover" },
    condition: { kind: "matches", card: "other", pick: { type: "enemy", control: "any" } },
    instructions: [{ verb: "CancelDamage", amount: 1 }, { verb: "ModifyStat", stat: "goatleafCover", amount: 1, until: "endOfRound", target: "subject" }],
  },
  // 303074 Bob: "After ~ enters play" (played or put into play): the search is offered with no Mount or Pony card in the deck, and the deck is shuffled (docs/brief.md).
  {
    id: "303074:response:1",
    cardCode: "303074",
    lines: ["303074:A:1"],
    timing: "response",
    trigger: "enteredPlay",
    subject: "self",
    instructions: [
      { verb: "Pick", pick: MOUNT_OR_PONY_IN_DECK, when: { kind: "canPick", pick: MOUNT_OR_PONY_IN_DECK } },
      { verb: "MovePicked", to: "hand", when: { kind: "canPick", pick: MOUNT_OR_PONY_IN_DECK } },
      { verb: "ShuffleDeck" },
    ],
  },
  // 303075 Bree Pony: Restricted is the keyword; two Ponies may go on one character (the publisher's answer).
  { id: "303075:constant:1", cardCode: "303075", lines: ["303075:A:1"], timing: "constant", instructions: [{ verb: "AttachesTo", hosts: [BREE_OR_HOBBIT] }] },
  // "Attached character gets +1 hit point" (as 22115:A:2), only while the host is a character.
  { id: "303075:constant:2", cardCode: "303075", lines: ["303075:A:2"], timing: "constant", condition: HOST_IS_CHARACTER, instructions: [{ verb: "ModifyStat", stat: "hitPoints", amount: 1, until: "whileSourceInPlay", target: "host" }] },
  // "When" the attached character takes the combat damage of an undefended attack: exhausting the Pony is the cost, and the damage goes down by 1 before it is placed (rr.cancel); at 0 the character takes none.
  {
    id: "303075:response:1",
    cardCode: "303075",
    lines: ["303075:A:3"],
    timing: "response",
    trigger: "damageDealt",
    subject: "host",
    cost: { kind: "exhaustSelf" },
    condition: { kind: "all", conditions: [{ kind: "undefended" }, { kind: "matches", card: "other", pick: { type: "enemy", control: "any" } }] },
    instructions: [{ verb: "CancelDamage", amount: 1 }],
  },
  // 303076 Half-pint: discarding it is the cost, paid first, so it is an Item attachment in the discard pile when the effect resolves. "Heal up to 2" heals what there is, even nothing, and "Then" goes on all the same (docs/brief.md).
  {
    id: "303076:action:1",
    cardCode: "303076",
    lines: ["303076:A:2"],
    timing: "action",
    cost: { kind: "discardSelf" },
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Refresh" }, HOST_IS_CHARACTER] },
    instructions: [{ verb: "Heal", amount: 2, target: "host" }, { verb: "Pick", pick: ITEM_IN_DISCARD }, { verb: "PutOnDeck", position: "top", target: "picked" }],
  },
  // 303077 Seasoned Forager: a hero its player controls; a player controls one copy at a time (alep.faq-303077), so a second is not played.
  {
    id: "303077:constant:1",
    cardCode: "303077",
    lines: ["303077:A:1"],
    timing: "constant",
    instructions: [
      { verb: "AttachesTo", hosts: [{ type: "hero", control: "you" }] },
      { verb: "PlayOnlyIf", condition: { kind: "not", condition: { kind: "count", pick: { type: "attachment", control: "you", names: ["Seasoned Forager"] }, min: 1 } } },
    ],
  },
  // "Limit 1 per player", the other half (alep.faq-303077): a Forager that comes under a player's control with its hero, while that player controls another, is discarded (to its owner's discard pile).
  {
    id: "303077:forced:1",
    cardCode: "303077",
    lines: ["303077:A:1"],
    timing: "forced",
    trigger: "changedControl",
    subject: "host",
    condition: { kind: "count", pick: { type: "attachment", control: "you", names: ["Seasoned Forager"] }, min: 2 },
    instructions: [{ verb: "Discard", target: { kind: "self" } }],
  },
  // Every hero its controller controls, not only the attached one: no resource from a player card effect (a resource the resource phase collects is no card effect).
  { id: "303077:constant:2", cardCode: "303077", lines: ["303077:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "noPlayerCardResources", amount: 1, until: "whileSourceInPlay", holders: { type: "hero", control: "you" } }] },
  // The next card its controller plays this phase that matches a sphere of the attached hero (a sphere the hero gained counts, a neutral card matches none) costs 1 less; it gives no resource match.
  { id: "303077:action:1", cardCode: "303077", lines: ["303077:A:3"], timing: "action", cost: { kind: "exhaustSelf" }, instructions: [{ verb: "ReduceNextCost", pick: { type: "card", control: "you" }, amount: 1, until: "endOfPhase", hostSphere: true }] },
  // 303078 Pint: the check is made as it is played (rr.attachment-cards).
  { id: "303078:constant:2", cardCode: "303078", lines: ["303078:A:1"], timing: "constant", instructions: [{ verb: "PlayOnlyIf", condition: { kind: "count", pick: { type: "character", control: "you", trait: "Bree", unique: true }, min: 1 } }] },
  { id: "303078:action:1", cardCode: "303078", lines: ["303078:A:3"], timing: "action", cost: { kind: "exhaustSelf" }, condition: HOST_DAMAGED, instructions: [{ verb: "Heal", amount: 1, target: "host" }] },
  { id: "303078:action:2", cardCode: "303078", lines: ["303078:A:4"], timing: "action", cost: { kind: "discardSelf" }, condition: HOST_DAMAGED, instructions: [{ verb: "Heal", amount: 5, target: "host" }] },
  // 303079 Scheming Staddler: once a phase for each Staddler (rr.limits). The damage goes to the attacking enemy (the event's other card: the attack is over by then), staged or engaged; an enemy that player card effects cannot touch takes none, and then the Response changes nothing.
  {
    id: "303079:response:1",
    cardCode: "303079",
    lines: ["303079:A:1"],
    timing: "response",
    trigger: "undefendedDamaged",
    subject: { type: "hero", control: "you" },
    limit: "oncePerPhase",
    instructions: [{ verb: "DamageCard", amount: 1, target: "other" }],
  },
  // 303080 Bree-land Protector: Devoted is the keyword. The cancel is Balin's (132002:A:1): the other shadow card is dealt, turned face up and resolved in the same step. "If this attack deals no damage": the combat damage of the attack, read after it (eorl/bree/verbs.ts).
  { id: "303080:response:1", cardCode: "303080", lines: ["303080:A:2"], timing: "response", trigger: "shadowPending", cost: { kind: "exhaustSelf" }, instructions: [{ verb: "CancelEffect" }, { verb: "DealShadowTo", target: "attacker" }, { verb: "ReturnIfNoDamage" }] },
  // 303081 A Stout Heart: only while the attack is undefended. Right after the attack's damage is placed, before the Responses to it (rr.delayed-effects), the hero it damaged (the other card) is picked: its controller, the defending player, may spend 1 resource from that hero's pool to lower their threat by 3.
  {
    id: "303081:response:1",
    cardCode: "303081",
    lines: ["303081:A:1"],
    timing: "response",
    trigger: "shadowPending",
    cost: { kind: "playEvent" },
    condition: { kind: "undefended" },
    instructions: [
      { verb: "CancelEffect" },
      {
        verb: "AfterAttack",
        onDamage: true,
        instructions: [
          {
            verb: "Choose",
            who: "actor",
            options: [
              {
                id: "spend",
                requires: { kind: "all", conditions: [{ kind: "dealt" }, { kind: "matches", card: "other", pick: OTHER_CAN_SPEND }] },
                instructions: [{ verb: "PickOther" }, { verb: "SpendResources", amount: 1, target: "picked" }, { verb: "LowerThreat", amount: 3, who: "actor" }],
              },
              { id: "decline", instructions: [] },
            ],
          },
        ],
      },
    ],
  },
  // 303082 Gift of Foresight: the printed Willpower is read as the card is played; one copy for each hero. Its +2 Defense holds while the hero was not committed to the quest this round (history: it stays off after the quest phase).
  { id: "303082:constant:1", cardCode: "303082", lines: ["303082:A:1"], timing: "constant", instructions: [{ verb: "AttachesTo", hosts: [{ type: "hero", control: "any", printedWillpower: 2 }], limitPerHost: true }] },
  {
    id: "303082:constant:2",
    cardCode: "303082",
    lines: ["303082:A:2"],
    timing: "constant",
    instructions: [{ verb: "ModifyStat", stat: "defense", amount: 2, until: "whileSourceInPlay", target: "host", when: { kind: "not", condition: { kind: "matches", card: "host", pick: { type: "hero", control: "any", questedThisRound: true } } } }],
  },
  // 303083 Archet Alekeeper: Devoted is the keyword. Each such attack gives +1 Attack, and the bonuses stack; while the ready fails (stage 1B) the +1 Attack still resolves.
  {
    id: "303083:response:1",
    cardCode: "303083",
    lines: ["303083:A:2"],
    timing: "response",
    trigger: "undefendedDamaged",
    subject: { type: "hero", control: "you" },
    instructions: [{ verb: "Ready", target: "self" }, { verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfPhase", target: "self" }],
  },
], { pool: TLOS });

export const REPLACES: readonly string[] = [];
