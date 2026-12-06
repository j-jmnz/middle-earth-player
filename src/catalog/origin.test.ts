import { describe, expect, it } from "vitest";

import { loadCards } from "../../scripts/data/load-cards.ts";
import { loadAnyScenario, loadCampaigns } from "../../scripts/data/load-scenarios.ts";
import { CAMPAIGNS } from "../../scripts/data/campaign-defs.ts";
import { PRODUCTS } from "../../scripts/data/product-defs.ts";
import { cardSchema } from "./card-facts.ts";
import { isFanMade, originOf } from "./origin.ts";
import { FAN_MADE_PUBLISHERS } from "./publishers.ts";
import { campaignDataSchema, scenarioDataSchema } from "./scenario-data.ts";

// The rule (docs/brief.md, Data sources, Fan-made content): a fan-made card, scenario and campaign names a declared publisher by id, and an official one carries no origin.
const fanMadePacks = new Set(PRODUCTS.filter((product) => product.publisher !== undefined).flatMap((product) => product.packs));

describe("origin of a card, a scenario and a campaign", () => {
  it("is the product's publisher for every card and scenario in data/, and official (none) everywhere else", () => {
    for (const card of loadCards()) {
      const fanMade = card.printings.some((printing) => fanMadePacks.has(printing.pack));
      expect(isFanMade(card), `${card.code} ${card.name}`).toBe(fanMade);
      if (card.origin) expect(card.origin.publisher in FAN_MADE_PUBLISHERS, card.code).toBe(true);
    }
    const campaigns = loadCampaigns();
    const ids = campaigns.flatMap((campaign) => campaign.scenarios);
    expect(ids.length).toBeGreaterThan(0);
    const productOfScenario = new Map(CAMPAIGNS.flatMap((campaign) => campaign.scenarios.map((scenario) => [scenario.id, scenario.product] as const)));
    for (const id of ids) {
      const scenario = loadAnyScenario(id);
      const publisher = PRODUCTS.find((product) => product.name === productOfScenario.get(id))?.publisher;
      expect(scenario.origin?.publisher, id).toBe(publisher);
    }
    for (const campaign of campaigns) expect(campaign.origin?.publisher, campaign.id).toBe(CAMPAIGNS.find((def) => def.id === campaign.id)?.publisher);
  });

  it("reaches a screen through the facts: the publisher's declared name from its id", () => {
    const base = loadAnyScenario(loadCampaigns()[0]?.scenarios[0] as string);
    const made = scenarioDataSchema.parse({ ...base, origin: { publisher: "alep" } });
    expect(originOf(made)).toEqual({ kind: "fan-made", id: "alep", publisher: "A Long-extended Party" });
    expect(isFanMade(made)).toBe(true);
    const campaign = campaignDataSchema.parse({ ...loadCampaigns()[0], origin: { publisher: "alep" } });
    expect(originOf(campaign)).toMatchObject({ kind: "fan-made", id: "alep" });
  });

  it("names the version of the set on a fan-made card, and refuses an origin with no publisher or a publisher no one declared", () => {
    const card = loadCards()[0] as NonNullable<ReturnType<typeof loadCards>[number]>;
    const made = cardSchema.parse({ ...card, origin: { publisher: "alep", version: "2026-12-06" } });
    expect(originOf(made)).toEqual({ kind: "fan-made", id: "alep", publisher: "A Long-extended Party", version: "2026-12-06" });
    expect(() => cardSchema.parse({ ...card, origin: { version: "1.2" } })).toThrow();
    expect(() => cardSchema.parse({ ...card, origin: { publisher: "A Long-extended Party" } })).toThrow();
    expect(() => originOf({ origin: { publisher: "nobody" } })).toThrow("not declared");
  });
});
