// The eorl family's pieces for The Gap of Rohan's player cards (src/catalog/families/eorl.ts; the engine is src/rules/families/eorl/bree/): the templates and the samples read-fields.test.ts checks them with.
import { cardRef } from "./amounts.ts";
import { amt, pck, type Samples, type Templates } from "./family-kit.ts";

export const BREE_TEMPLATES: Templates = {
  // The cost is read where an attachment's cost is set (eorl/bree/discount.ts): the first play of a card the pick names, on a host the second pick names, each round.
  ReduceFirstOnOtherHost: (i, ctx) => ({
    text: `the first ${pck(i.pick, ctx)} the acting player plays each round on ${pck(i.host, ctx)} other than this card costs ${amt(i.amount, ctx)} less (a later one, a play on this card and a play on any other host cost the printed amount)`,
    read: ["pick", "host", "amount"],
  }),
  // The card drawn is the card picked, so the steps after it read it.
  DrawAndPick: () => ({ text: "the acting player draws 1 card, and that card is the picked card (nothing is picked when the deck is empty)", read: [] }),
  // In a Response it waits on the attack; run after the attack it names the card that used it.
  ReturnIfNoDamage: (i) => ({
    text: i.of == null ? `after the attack in progress, ${cardRef("self")} returns to its owner's hand if the attack dealt no combat damage (the damage placed on the defending character or hero; a shadow effect's damage is not counted), and stays when it left play meanwhile` : `${cardRef(i.of)} returns to its owner's hand when the attack's combat damage was 0`,
    read: ["of"],
  }),
  // The other card of the effect: the hero an attack damaged, in an effect that runs after the attack.
  PickOther: () => ({ text: "the card the effect answers as its other card (the hero the attack damaged) is the picked card", read: [] }),
};

export const BREE_SAMPLES: Samples = {
  ReduceFirstOnOtherHost: [{ verb: "ReduceFirstOnOtherHost", pick: { type: "attachment", control: "you", trait: "Item" }, host: { type: "character", control: "any", traits: ["Bree", "Hobbit"] }, amount: 1 }],
  DrawAndPick: [{ verb: "DrawAndPick" }],
  ReturnIfNoDamage: [{ verb: "ReturnIfNoDamage" }, { verb: "ReturnIfNoDamage", of: "i1" }],
  PickOther: [{ verb: "PickOther" }],
};
