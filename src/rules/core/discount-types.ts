import type { PickSpec } from "../../catalog/boundary.ts";

// "Reduce the cost of the next Silvan ally you play this phase by 1": spent by the first card that matches.
// `anySeat`: any player's next matching card spends it. The card that spends it gains Doomed `doomed`, needs no resource match
// (`noMatch`) and cannot quest this round (`cannotQuest`). `used`: it lasts until spent.
export type Discount = {
  seat: number;
  sourceId: string;
  pick: PickSpec;
  amount: number;
  until: "endOfPhase" | "endOfRound" | "used";
  min?: number;
  anySeat?: true;
  doomed?: number;
  noMatch?: true;
  cannotQuest?: true;
  // The discount is Secrecy the card gains: it counts only while the seat's threat is 20 or less ("the next card you play this phase gains Secrecy 1", 301004:A:2).
  secrecy?: true;
  // Only this card spends it ("reduce its cost by 2 for the first round", 301002:A:1).
  cardId?: string;
  // Only in this round (a Setup discount "for the first round" is made before the round begins, which would end an `endOfRound` one at once): with `until: "used"`, it is ignored in any other round.
  round?: number;
  // A discount a card effect adds on top of the others (a Secrecy gain, a search's cost cut): every one that fits the card applies and is spent with it, where the others apply the first one only.
  stacks?: true;
  // Only a card played from the hand spends it ("the next Spell card played from your hand", 308003:A:1).
  fromHand?: true;
};
