// Rules: rr.campaign-mode, mec109.campaign-mode, tdom.campaign-mode (data/rules/entries.json).
import { CAMPAIGN_GROUPS } from "../../../src/catalog/campaign-groups.ts";
import type { CampaignData, CampaignIndexEntry } from "../../../src/catalog/scenario-data.ts";
import { PLAYABLE_SCENARIOS } from "../../../src/campaign/playable.ts";

import { CAMPAIGNS, LORD_OF_THE_RINGS_SAGA, productListsScenario } from "../campaign-defs.ts";
import type { Overrides } from "./cards.ts";
import { UNLISTED_SCENARIOS } from "./fan-made/alep-cards.ts";
import type { RawData } from "./load-raw.ts";

// data/campaigns/index.json. A built campaign lists the scenario count Hall of Beorn gives its products and is playable when
// at least one of its scenarios is (src/campaign/playable.ts); otherwise its tile stays locked. Each override campaign or box is
// locked, counted from the scenarios Hall of Beorn lists under its products, which no other entry names. A campaign
// override names its RCO box; a cycle has none. The file keeps the build order (the effect barrel's); `position` is
// the order every list shows.
export function buildCampaignIndex(
  raw: Pick<RawData, "scenarioIndex">,
  overrides: Pick<Overrides, "campaigns">,
  built: CampaignData | readonly CampaignData[],
  playable: readonly string[] = PLAYABLE_SCENARIOS,
): CampaignIndexEntry[] {
  const count = (products: ReadonlySet<string>): number => raw.scenarioIndex.filter((entry) => products.has(entry.Product)).length;
  const list = Array.isArray(built) ? (built as readonly CampaignData[]) : [built as CampaignData];
  const index: Omit<CampaignIndexEntry, "position">[] = [];
  // The products a listed entry already counts. Built campaigns may share one (The Dark of Mirkwood is in two); an override may not.
  const claimed = new Map<string, string>();
  for (const campaign of list) {
    const def = CAMPAIGNS.find((item) => item.id === campaign.id);
    if (!def) throw new Error(`campaign index: ${campaign.id} has no definition in scripts/data/campaign-defs.ts`);
    // Every scenario Hall of Beorn lists under the campaign's products is built, and no other.
    // The scenarios of a product Hall of Beorn lists none for (UNLISTED_SCENARIOS) are built and not listed.
    const unlisted = def.scenarios.filter((scenario) => scenario.product in UNLISTED_SCENARIOS && campaign.scenarios.includes(scenario.id)).length;
    const listed = raw.scenarioIndex.filter((entry) => def.products.some((name) => productListsScenario(name, entry))).length + unlisted;
    if (listed !== campaign.scenarios.length) throw new Error(`campaign index: ${campaign.id} builds ${campaign.scenarios.length} scenarios, Hall of Beorn lists ${listed}`);
    for (const product of def.products) claimed.set(product, campaign.id);
    index.push({ id: campaign.id, name: campaign.name, ...(def.publisher !== undefined ? { origin: { publisher: def.publisher } } : {}), scenarioCount: campaign.scenarios.length, playable: campaign.scenarios.some((id) => playable.includes(id)), kind: def.kind ?? "campaign", box: null, group: def.group, released: def.released });
  }
  for (const campaign of overrides.campaigns) {
    const empty = campaign.products.filter((product) => count(new Set([product])) === 0);
    if (empty.length > 0) throw new Error(`campaign index: ${campaign.id} names products Hall of Beorn lists no scenario for: ${empty.join(", ")}`);
    const scenarioCount = count(new Set(campaign.products));
    for (const product of campaign.products) {
      const other = claimed.get(product);
      if (other !== undefined) throw new Error(`campaign index: ${campaign.id} and ${other} both name the product ${product}`);
      claimed.set(product, campaign.id);
    }
    if ((campaign.kind === "campaign") !== (campaign.box !== undefined)) throw new Error(`campaign index: ${campaign.id} is a ${campaign.kind}; a campaign names its box and a cycle does not`);
    index.push({ id: campaign.id, name: campaign.name, scenarioCount, playable: false, kind: campaign.kind, box: campaign.box ?? null, group: campaign.group, released: campaign.released });
  }
  return withPositions(index);
}

// The order every list shows: by group (CAMPAIGN_GROUPS: the core set and the cycles, the sagas, the standalone packs; user report, issue #414),
// then by the release of the product that first printed the scenarios, then id. The Lord of the Rings saga boxes stay together in book order,
// all placed at the Fellowship's release (user decision, 2026-11-11).
function withPositions(index: readonly Omit<CampaignIndexEntry, "position">[]): CampaignIndexEntry[] {
  const fellowship = index.find((entry) => entry.id === LORD_OF_THE_RINGS_SAGA[0])?.released;
  const key = (entry: Omit<CampaignIndexEntry, "position">): [number, string, number, string] => {
    const group = CAMPAIGN_GROUPS.indexOf(entry.group);
    const book = LORD_OF_THE_RINGS_SAGA.indexOf(entry.id);
    return book >= 0 && fellowship !== undefined ? [group, fellowship, book, ""] : [group, entry.released, -1, entry.id];
  };
  const order = [...index].sort((left, right) => {
    const [a, b] = [key(left), key(right)];
    return a[0] - b[0] || a[1].localeCompare(b[1]) || a[2] - b[2] || a[3].localeCompare(b[3]);
  });
  return index.map((entry) => ({ ...entry, position: order.indexOf(entry) + 1 }));
}
