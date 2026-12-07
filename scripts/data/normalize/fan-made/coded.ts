import { PRODUCTS } from "../../product-defs.ts";
import type { HobCard } from "../../sources/hallofbeorn.ts";

// The card sets of the products a fan-made publisher prints (ProductDef.publisher).
export const FAN_MADE_SETS: ReadonlySet<string> = new Set(PRODUCTS.filter((product) => product.publisher !== undefined).map((product) => product.name));

// A card of a fan-made product that gets no code would be dropped without a message (addProductCards skips it): the build stops instead.
export function assertFanMadeCoded(cards: readonly HobCard[], codeOf: (card: HobCard) => string | undefined | null, fanMadeSets: ReadonlySet<string> = FAN_MADE_SETS): void {
  for (const card of cards) if (fanMadeSets.has(card.CardSet) && !codeOf(card)) throw new Error(`${card.CardSet} ${card.Title} (#${card.Number}) has no code: add a productCodes rule for the set to data/overrides.json`);
}
