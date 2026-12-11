import type { Effect, PickSpec } from "../../../catalog/boundary.ts";

// Records of The Shire's Reckoning (ALeP, 307001 to 307023) whose mechanics only this pack prints (src/catalog/families/shire.ts). The other lines of the pack are in src/effects/authored/pool/TSR.ts.
const MINSTREL: PickSpec = { type: "character", control: "any", trait: "Minstrel" };

const LOBELIA: PickSpec = { type: "hero", control: "you", names: ["Lobelia Sackville-Baggins"] };
const ITEM_IN_PLAY: PickSpec = { type: "attachment", control: "any", trait: "Item", payableAttach: true };
const ITEM_IN_HAND: PickSpec = { type: "attachment", control: "any", from: "hand", trait: "Item", payableAttach: true };
// Each option: pick the Item, pay its printed cost X from any of the player's heroes (no sphere match, alep.faq-307004), pick Lobelia, attach it to her.
const SPEND = [{ verb: "SpendResources", amount: { stat: "cost", of: "picked" } }] as const;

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
];

export const REPLACES: readonly string[] = [];
