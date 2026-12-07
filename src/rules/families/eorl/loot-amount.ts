// Rules: alep.loot-piles (data/rules/entries.json).
// The numbers a record reads from a loot pile (the amount `loot`, docs/scenarios/oaths-of-the-rohirrim/ambush-at-erelas.md, Loot piles): the cards, the highest printed cost, and the different costs, spheres and card types. A pile card's text is blank; its cost, sphere and card
// type are kept (alep.loot-piles). A printed X cost counts 0 for the highest cost and is one value of its own for the different costs (recommended, the box file's Vocabulary readings); Neutral is a sphere.
import type { Amount } from "../../../catalog/boundary.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { AmountScope } from "../../interpret/amounts.ts";
import { refCard } from "../../interpret/amounts.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { lootPile } from "./looter.ts";

/** The cards of the pile held by `holderId` that the filter `type` (an ally or an attachment) leaves in. */
function pileCards(state: ScenarioState, holderId: string, type: "ally" | "attachment" | undefined, ctx: ReduceContext): string[] {
  return lootPile(state, holderId).filter((id) => type == null || printedOf(ctx.cards, state.cards[id]?.code ?? "").type === type);
}

/** The amount `loot`: the family's own read of a pile, or null for any other amount. */
export function lootAmount(state: ScenarioState, amount: Exclude<Amount, number>, scope: AmountScope, ctx: ReduceContext): number | null {
  const read = amount.loot;
  if (!read) return null;
  const holder = refCard(state, read.of, scope);
  if (!holder || !state.cards[holder] || (read.staging === true && state.cards[holder]?.zone !== "staging")) return 0;
  const cards = pileCards(state, holder, read.type, ctx).map((id) => printedOf(ctx.cards, state.cards[id]?.code ?? ""));
  switch (read.measure) {
    case "count":
      return cards.length;
    case "highestCost":
      return Math.max(0, ...cards.map((card) => (card.costX ? 0 : (card.cost ?? 0))));
    case "distinctCosts":
      return new Set(cards.map((card) => (card.costX ? "X" : (card.cost ?? 0)))).size;
    case "distinctSpheres":
      return new Set(cards.map((card) => card.sphere ?? "none")).size;
    case "distinctTypes":
      return new Set(cards.map((card) => card.type)).size;
  }
}

/** The pile cards of `holderId` that count for an `eachAttached` pick with `lootPile`: those of the pick's `cardType` (the printed type; a pile card's `type` filter would read an ally under its holder as an attachment). */
export function lootCountOf(state: ScenarioState, holderId: string, cardType: string | undefined, ctx: ReduceContext): number {
  return lootPile(state, holderId).filter((id) => cardType == null || printedOf(ctx.cards, state.cards[id]?.code ?? "").type === cardType).length;
}
