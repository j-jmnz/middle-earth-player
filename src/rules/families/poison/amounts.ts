// Rules: hob.venom-poison (data/rules/entries.json); ledger lines 132034:A:1, 905802:A:2, 905805:A:1.
import type { Amount } from "../../../catalog/boundary.ts";

import type { AmountScope } from "../../interpret/amounts.ts";
import { refCard } from "../../interpret/amounts.ts";
import type { ScenarioState } from "../../core/state.ts";
import { poisonOf } from "./poison.ts";

/** The poison in play: every poison card under a character, whoever controls it. */
export function poisonInPlay(state: ScenarioState): number {
  return Object.values(state.cards).filter((card) => card.poison === true && card.zone === "under").length;
}

/** The amounts `poison` (the poison under the card the reference names, 0 with no card) and `poisonInPlay`. Null for any other amount. */
export function poisonAmount(state: ScenarioState, amount: Exclude<Amount, number>, scope: AmountScope): number | null {
  if (amount.poisonInPlay === true) return poisonInPlay(state);
  if (amount.poison == null) return null;
  const id = refCard(state, amount.poison, scope);
  return id ? poisonOf(state, id) : 0;
}
