// Rules: alep.loot-piles (data/rules/entries.json).
// The cards a pick with the filter `lootPile` starts from (docs/scenarios/oaths-of-the-rohirrim/ambush-at-erelas.md, Loot piles): the cards in the loot piles of every enemy and objective (`any`), or in the pile of the source, the card the event is about, the source's host or the attacking enemy.
import type { PickSpec } from "../../../catalog/boundary.ts";
import { frameScope, refCard } from "../../interpret/amounts.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { ScenarioState } from "../../core/state.ts";
import { lootPile } from "./looter.ts";

/** The pool hook of the eorl family: the pile cards for a pick with `lootPile`, null for any other pick. A pile of a card that left play is still a pile until it is dealt with (loot-leave.ts), so only the cards `loot` marks are read. */
export function lootPool(state: ScenarioState, spec: PickSpec, asking: number, sourceId: string | null, _ctx: ReduceContext): string[] | null {
  if (!spec.lootPile) return null;
  if (spec.lootPile === "any") return Object.values(state.cards).filter((card) => card.loot === true && card.zone === "under").sort((left, right) => (left.stackedAt ?? 0) - (right.stackedAt ?? 0)).map((card) => card.id);
  const holder = refCard(state, spec.lootPile, frameScope(state, asking, sourceId));
  return holder ? lootPile(state, holder) : [];
}
