import type { Card } from "../../../src/catalog/card-facts.ts";
import { isPublisherId, type PublisherId } from "../../../src/catalog/publishers.ts";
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

/** The publisher of each pack a fan-made product prints: the one decision of which pack is fan-made, which the card stamp and the catalog's pack rows both read. */
export function publisherByPack(products: readonly Publishable[] = PRODUCTS): Map<string, PublisherId> {
  const publisherOfPack = new Map<string, PublisherId>();
  for (const product of products) if (product.publisher !== undefined) for (const pack of product.packs) publisherOfPack.set(pack, product.publisher);
  return publisherOfPack;
}

/** The cards with `origin` stamped on each one printed in a fan-made product's packs. A card printed in both a fan-made and another pack, or in two publishers' packs, is a build failure, as is a ledger entry (either side) that names another publisher than the pack. */
export function stampCardOrigins(cards: readonly Card[], ledger: Pick<Ledger, "byKey">, products: readonly Publishable[] = PRODUCTS): Card[] {
  const publisherOfPack = publisherByPack(products);
  return cards.map((card) => {
    const publishers = card.printings.map((printing) => publisherOfPack.get(printing.pack));
    const first = publishers[0];
    if (publishers.some((publisher) => publisher !== first)) throw new Error(`Card ${card.code} ${card.name} is printed in packs of different origins (${publishers.map((publisher) => publisher ?? "official").join(", ")})`);
    const entries = (["A", "B"] as const).flatMap((side) => {
      const entry = ledger.byKey.get(`${card.code}.${side}`);
      return entry === undefined ? [] : [{ side, entry }];
    });
    for (const { side, entry } of entries) {
      if (entry.publisher !== first) throw new Error(`Card ${card.code} ${card.name}: its ledger entry for side ${side} names the publisher ${entry.publisher ?? "(none, official)"} and its pack ${first ?? "none (official)"}`);
    }
    if (first === undefined) return card;
    const version = entries.find(({ entry }) => entry.version !== undefined)?.entry.version;
    // RingsDB's picture path of a fan-made card is no source for it: the picture is the publisher's pinned file, found through the uuid (printed/fan-made-pins.ts).
    return { ...card, imagesrc: null, origin: version === undefined ? { publisher: first } : { publisher: first, version } };
  });
}

/** What makes the publisher declarations disagree: an undeclared id, a campaign and its products of different publishers, a product that a campaign of another publisher uses. */
export function publisherProblems(campaigns: readonly Pick<CampaignDef, "id" | "publisher" | "products" | "scenarios">[], products: readonly Publishable[] = PRODUCTS): string[] {
  const problems: string[] = [];
  for (const product of products) if (product.publisher !== undefined && !isPublisherId(product.publisher)) problems.push(`product ${product.name}: the publisher ${product.publisher} is not declared in src/catalog/publishers.ts`);
  for (const campaign of campaigns) {
    if (campaign.publisher !== undefined && !isPublisherId(campaign.publisher)) problems.push(`campaign ${campaign.id}: the publisher ${campaign.publisher} is not declared in src/catalog/publishers.ts`);
    for (const name of new Set([...campaign.products, ...campaign.scenarios.map((scenario) => scenario.product)])) {
      const publisher = publisherOfProduct(name, products);
      if (publisher !== campaign.publisher) problems.push(`campaign ${campaign.id} is ${campaign.publisher ?? "official"} and its product ${name} is ${publisher ?? "official"}`);
    }
  }
  return problems;
}

/** The synced RingsDB packs that are ALeP's (named in `alepPacks`, or named "ALeP - ...") and that no product of a publisher prints: their cards would be built with no origin. */
export function unpublishedPackProblems(packs: readonly { code: string; name: string }[], alepPacks: readonly string[], products: readonly Publishable[] = PRODUCTS): string[] {
  const published = publisherByPack(products);
  return packs.filter((pack) => (alepPacks.includes(pack.code) || pack.name.startsWith("ALeP -")) && !published.has(pack.code)).map((pack) => `the pack ${pack.code} (${pack.name}) is ALeP's and no product with a publisher prints it`);
}
