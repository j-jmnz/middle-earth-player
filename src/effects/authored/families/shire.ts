import type { Effect, PickSpec } from "../../../catalog/boundary.ts";

// Records of The Shire's Reckoning (ALeP, 307001 to 307023) whose mechanics only this pack prints (src/catalog/families/shire.ts). The other lines of the pack are in src/effects/authored/pool/TSR.ts.
const MINSTREL: PickSpec = { type: "character", control: "any", trait: "Minstrel" };

const LOBELIA: PickSpec = { type: "hero", control: "you", names: ["Lobelia Sackville-Baggins"] };
const ITEM_IN_PLAY: PickSpec = { type: "attachment", control: "any", trait: "Item", payableAttach: true };
const ITEM_IN_HAND: PickSpec = { type: "attachment", control: "any", from: "hand", trait: "Item", payableAttach: true };
// Each option: pick the Item, pay its printed cost X from any of the player's heroes or a card of theirs in play that collects resources (no sphere match, alep.faq-307004), pick Lobelia, attach it to her.
const SPEND = [{ verb: "SpendResources", amount: { stat: "cost", of: "picked" }, anyPool: true }] as const;

// The Riddle-game and Hungry Creature (307022, 307023; alep.faq-307022). The contract names its cards by the flags its Setup puts on them (`riddleRole`); the Creature places tokens on the contract it finds by title.
const RIDDLE_GAME: PickSpec = { type: "card", control: "you", names: ["The Riddle-game"] };
const CREATURE: PickSpec = { type: "enemy", control: "any", staging: true, names: ["Hungry Creature"] };
const THIEF: PickSpec = { type: "hero", control: "you", riddleRole: "thief" };
const PRESENT: PickSpec = { type: "attachment", control: "any", riddleRole: "present" };
const SIDE_B = { kind: "faceUp", side: "B" } as const;
const THIEF_HOLDERS = { type: "hero", control: "you", riddleRole: "thief" } as const;
const FROM_HAND: PickSpec = { type: "card", control: "you", from: "hand", costOfOther: true, discarded: true };

export const RECORDS: readonly Effect[] = [
  // Goldberry. "Response: After you play a Song event, attach it to a Minstrel character. It counts as a Song attachment with a blank text box. (Limit once per round.)"
  {
    id: "307003:response:1",
    cardCode: "307003",
    lines: ["307003:A:2"],
    timing: "response",
    trigger: "eventResolved",
    eventSeat: "you",
    subject: { type: "card", control: "you", cardType: "event", trait: "Song" },
    limit: "oncePerRound",
    condition: { kind: "canPick", pick: MINSTREL },
    instructions: [{ verb: "Pick", pick: MINSTREL }, { verb: "AttachSubjectEvent" }],
  },
  // Lobelia Sackville-Baggins. "Action: Choose an Item attachment in play or in a player's hand. Pay X resources to attach it to Lobelia Sackville-Baggins, even if she is ineligible for it. X is its printed cost. (Limit once per round.)"
  {
    id: "307004:action:1",
    cardCode: "307004",
    lines: ["307004:A:2"],
    timing: "action",
    limit: "oncePerRound",
    condition: { kind: "any", conditions: [{ kind: "canPick", pick: ITEM_IN_PLAY }, { kind: "canPick", pick: ITEM_IN_HAND }] },
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "inPlay", requires: { kind: "canPick", pick: ITEM_IN_PLAY }, instructions: [{ verb: "Pick", pick: ITEM_IN_PLAY }, ...SPEND, { verb: "Pick", pick: LOBELIA }, { verb: "AttachPicked" }] }, { id: "inHand", requires: { kind: "canPick", pick: ITEM_IN_HAND }, instructions: [{ verb: "Pick", pick: ITEM_IN_HAND }, ...SPEND, { verb: "Pick", pick: LOBELIA }, { verb: "AttachPicked" }] }] }],
  },
  // The Riddle-game. Side A Setup: "Choose a hero you control to be the Thief. If the Thief has the Hobbit trait, place 1 progress token here. Choose an attachment in your collection with the guarded (X) keyword to be the Birthday-present. Attach it to the Thief,
  // ignoring the guarded (X) keyword. Search your collection for Hungry Creature and put it into play engaged with you. Flip this card over."
  {
    id: "307022:setup:1",
    cardCode: "307022",
    lines: ["307022:A:1"],
    timing: "setup",
    instructions: [
      { verb: "Pick", pick: { type: "hero", control: "you" } },
      { verb: "ModifyStat", stat: "theThief", amount: 1, until: "whileSourceInPlay", target: "picked" },
      { verb: "PlaceProgressOn", amount: 1, target: "self", when: { kind: "matches", card: "picked", pick: { type: "hero", control: "you", trait: "Hobbit" } } },
      { verb: "TakeGuardedFromCollection" },
      { verb: "ModifyStat", stat: "theBirthdayPresent", amount: 1, until: "whileSourceInPlay", target: "picked" },
      { verb: "PutIntoPlay", card: "picked", unguarded: true, host: THIEF },
      { verb: "TakeCardFromCollection", code: "307023" },
      { verb: "EngagePickedSetAside" },
      { verb: "FlipCard" },
    ],
  },
  // Side B: "The Thief cannot be discarded from play or ready more than once per phase."
  {
    id: "307022:constant:1",
    cardCode: "307022",
    lines: ["307022:B:1"],
    timing: "constant",
    condition: SIDE_B,
    instructions: [
      { verb: "ModifyStat", stat: "cannotBeDiscardedByPlayer", amount: 1, until: "whileSourceInPlay", holders: THIEF_HOLDERS },
      { verb: "ModifyStat", stat: "cannotBeDiscardedByEncounter", amount: 1, until: "whileSourceInPlay", holders: THIEF_HOLDERS },
      { verb: "ModifyStat", stat: "readyOncePerPhase", amount: 1, until: "whileSourceInPlay", holders: THIEF_HOLDERS },
    ],
  },
  // "Forced: After you place a third progress token here, remove Hungry Creature and The Riddle-game from the game."
  { id: "307022:forced:1", cardCode: "307022", lines: ["307022:B:2"], timing: "forced", trigger: "riddleProgressThird", subject: "self", condition: SIDE_B, instructions: [{ verb: "Pick", pick: CREATURE }, { verb: "RemoveFromGame", card: "picked" }, { verb: "RemoveFromGame", self: true }] },
  // "Forced: After you place a third damage token here, remove Hungry Creature, the Thief, the Birthday-present, and The Riddle-game from the game."
  {
    id: "307022:forced:2",
    cardCode: "307022",
    lines: ["307022:B:3"],
    timing: "forced",
    trigger: "riddleDamageThird",
    subject: "self",
    condition: SIDE_B,
    instructions: [{ verb: "Pick", pick: CREATURE }, { verb: "RemoveFromGame", card: "picked" }, { verb: "Pick", pick: PRESENT }, { verb: "RemoveFromGame", card: "picked" }, { verb: "Pick", pick: THIEF }, { verb: "RemoveFromGame", card: "picked" }, { verb: "RemoveFromGame", self: true }],
  },
  // Hungry Creature. "Cannot attack or be attacked. Immune to other card effects (except for The Riddle-game)."
  {
    id: "307023:constant:1",
    cardCode: "307023",
    lines: ["307023:A:1"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "cannotAttack", amount: 1, until: "whileSourceInPlay" },
      { verb: "ModifyStat", stat: "cannotBeAttacked", amount: 1, until: "whileSourceInPlay" },
      { verb: "ModifyStat", stat: "immuneExceptRiddleGame", amount: 1, until: "whileSourceInPlay" },
    ],
  },
  // "Forced: When Hungry Creature is dealt a shadow card, look at it and note its Threat. The engaged player may discard a card from their hand with a matching printed cost to place 1 progress token on The Riddle-game. Otherwise, place 1 damage token on The Riddle-game."
  // The Threat of a treachery or an X Threat, and the printed cost X, count 0 (alep.faq-307022).
  {
    id: "307023:forced:1",
    cardCode: "307023",
    lines: ["307023:A:2"],
    timing: "forced",
    trigger: "shadowDealtTo",
    subject: "self",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "discard", requires: { kind: "canPick", pick: FROM_HAND }, instructions: [{ verb: "Pick", pick: FROM_HAND }, { verb: "DiscardPicked" }, { verb: "Pick", pick: RIDDLE_GAME }, { verb: "RiddleToken", kind: "progress" }] },
          { id: "damage", instructions: [{ verb: "Pick", pick: RIDDLE_GAME }, { verb: "RiddleToken", kind: "damage" }] },
        ],
      },
    ],
  },
];

export const REPLACES: readonly string[] = [];
