import type { Card } from "../../../src/catalog/card-facts.ts";
import { FAN_MADE_PUBLISHERS, isPublisherId, type PublisherId } from "../../../src/catalog/publishers.ts";
import type { CampaignDef } from "../campaign-defs.ts";
import type { Ledger } from "../printed/ledger.ts";
import { PRODUCTS, type ProductDef } from "../product-defs.ts";

// What the build writes as `origin` (src/catalog/origin.ts): the publisher id of a fan-made card, scenario and campaign, and nothing on an official one. The
// publisher is declared on the product (a box: ProductDef.publisher) and on the campaign (CampaignDef.publisher); the version of a card's set comes from the
// ledger entry that names it (printed/ledger.ts). docs/brief.md, Data sources, Fan-made content.

type Publishable = Pick<ProductDef, "name" | "packs" | "publisher">;

/** The publisher of the product `name`, or undefined for an official one. */
export function publisherOfProduct(name: string, products: readonly Publishable[] = PRODUCTS): PublisherId | undefined {
  return products.find((product) => product.name === name)?.publisher;
}

/** The cards with `origin` stamped on each one printed in a fan-made product's packs. A card printed in both a fan-made and another pack, or in two publishers' packs, is a build failure. */
export function stampCardOrigins(cards: readonly Card[], ledger: Pick<Ledger, "byKey">, products: readonly Publishable[] = PRODUCTS): Card[] {
  const publisherOfPack = new Map<string, PublisherId>();
  for (const product of products) if (product.publisher !== undefined) for (const pack of product.packs) publisherOfPack.set(pack, product.publisher);
  return cards.map((card) => {
    const publishers = card.printings.map((printing) => publisherOfPack.get(printing.pack));
    const first = publishers[0];
    if (publishers.some((publisher) => publisher !== first)) throw new Error(`Card ${card.code} ${card.name} is printed in packs of different origins (${publishers.map((publisher) => publisher ?? "official").join(", ")})`);
    const entry = ledger.byKey.get(`${card.code}.A`);
    if ((entry?.publisher ?? undefined) !== first && entry !== undefined) throw new Error(`Card ${card.code} ${card.name}: its ledger entry names the publisher ${entry.publisher ?? "(none, official)"} and its pack ${first ?? "none (official)"}`);
    if (first === undefined) return card;
    return { ...card, origin: entry?.version === undefined ? { publisher: first } : { publisher: first, version: entry.version } };
  });
}

/** What makes the publisher declarations disagree: an undeclared id, a campaign and its products of different publishers, a product that a campaign of another publisher uses. */
export function publisherProblems(campaigns: readonly Pick<CampaignDef, "id" | "publisher" | "products" | "scenarios">[], products: readonly Publishable[] = PRODUCTS): string[] {
  const problems: string[] = [];
  for (const product of products) if (product.publisher !== undefined && !isPublisherId(product.publisher)) problems.push(`product ${product.name}: the publisher ${product.publisher} is not declared in src/catalog/publishers.ts`);
  for (const campaign of campaigns) {
    if (campaign.publisher !== undefined && !(campaign.publisher in FAN_MADE_PUBLISHERS)) problems.push(`campaign ${campaign.id}: the publisher ${campaign.publisher} is not declared in src/catalog/publishers.ts`);
    for (const name of new Set([...campaign.products, ...campaign.scenarios.map((scenario) => scenario.product)])) {
      const publisher = publisherOfProduct(name, products);
      if (publisher !== campaign.publisher) problems.push(`campaign ${campaign.id} is ${campaign.publisher ?? "official"} and its product ${name} is ${publisher ?? "official"}`);
    }
  }
  return problems;
}
