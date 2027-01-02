// data/progression.json: the paths of a progression (docs/brief.md, Progression), built offline from RingsDB's pack dates (data/raw/ringsdb/packs.json),
// the products of scripts/data/product-defs.ts with their scenarios (scripts/data/campaign-defs.ts) and the cards (a pack with a deck-legal card gives
// the step player cards). The release steps of the Nightmare decks are a list of their own beside the steps (nightmare-releases.ts).
import type { Card } from "../../src/catalog/card-facts.ts";
import type { RingsDbPack } from "../../src/catalog/boundary.ts";
import type { CampaignData } from "../../src/catalog/scenario-data.ts";
import { progressionSchema, type ProgressionPath, type ProgressionSource, type ProgressionStep } from "../../src/campaign/progression/schema.ts";
import { CAMPAIGNS, type CampaignDef } from "./campaign-defs.ts";
import { NIGHTMARE_DECKS } from "./nightmare-defs.ts";
import { NIGHTMARE_RELEASES, type NightmareRelease } from "./nightmare-releases.ts";
import type { Overrides } from "./normalize/cards.ts";
import { PRODUCTS, type ProductDef } from "./product-defs.ts";

// The 2011 Core Set is the first step of the original path. The sources hold its three quests under the Revised Core Set, which prints the same ones.
const CORE_STEP = { id: "core-set", name: "Core Set", product: "Core Set", pack: "Core", scenariosOf: "Revised Core Set" } as const;

// Why a pack with deck-legal cards is in no step of the original path. A pack with none (a print-on-demand scenario, a Campaign Expansion) needs no entry
// (`UNPLACED_NO_CARDS`). A pack in this list that a step holds, or one that is not in the data, fails the build, so an entry cannot outlive its reason.
const UNPLACED_REASONS: Readonly<Record<string, string>> = {
  RevCore: "The Revised Core Set reprints the Core Set, which the original path holds.",
  DoD: "A Starter Deck of the revised line, which the original path does not hold.",
  EoL: "A Starter Deck of the revised line, which the original path does not hold.",
  DoG: "A Starter Deck of the revised line, which the original path does not hold.",
  RoR: "A Starter Deck of the revised line, which the original path does not hold.",
  Starter: "The Two-Player Limited Edition Starter is a reprint box of Core Set cards, and the original path holds the Core Set.",
};
const UNPLACED_NO_CARDS = "The pack prints no deck-legal card: it gives a step no player card.";

const slug = (name: string): string =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

type Placed = { step: ProgressionStep; sort: [string, number, number] };

// The packs of the path's steps and the product whose release they are: a product's own pack, or the RingsDB twin of a saga reprint.
function packsOf(product: ProductDef): readonly string[] {
  return product.twinPack === null ? product.packs : [product.twinPack];
}

function campaignOf(id: string): CampaignDef {
  const found = CAMPAIGNS.find((campaign) => campaign.id === id);
  if (found === undefined) throw new Error(`progression: no campaign ${id} in scripts/data/campaign-defs.ts`);
  return found;
}

export type ProgressionInputs = {
  packs: readonly Pick<RingsDbPack, "code" | "position" | "cycle_position" | "available">[];
  cards: readonly Pick<Card, "deckLegal" | "printings">[];
  campaigns: readonly Pick<CampaignData, "id" | "scenarios">[];
  overrides: Pick<Overrides, "progressionDates">;
  // The pack codes of the official switches (data/collection.json) and the fan-made packs: the unplaced list covers them.
  knownPacks: readonly string[];
};

// The original release order: the 2011 Core Set, then every product with a built scenario at its release date, the fan-made ones after the official.
export function buildOriginalPath(input: ProgressionInputs, products: readonly ProductDef[] = PRODUCTS): ProgressionPath {
  const ringsDb = new Map(input.packs.map((pack) => [pack.code, pack]));
  const dated = (code: string): { date: string; pack: (typeof input.packs)[number] } => {
    const pack = ringsDb.get(code);
    if (pack === undefined) throw new Error(`progression: RingsDB lists no pack ${code}`);
    const date = input.overrides.progressionDates.find((entry) => entry.pack === code)?.available ?? pack.available;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`progression: pack ${code} has no release date (add one to data/overrides.json, progressionDates)`);
    return { date, pack };
  };
  const withCards = new Set(input.cards.filter((card) => card.deckLegal).flatMap((card) => card.printings.map((printing) => printing.pack)));
  const built = new Set(input.campaigns.flatMap((campaign) => campaign.scenarios));
  // A product's quests in printed order, across every campaign that lists it (The Dark of Mirkwood is in two), those the app builds.
  const scenariosOf = (name: string): string[] => [...new Set(CAMPAIGNS.flatMap((campaign) => campaign.scenarios.filter((scenario) => scenario.product === name).map((scenario) => scenario.id)))].filter((id) => built.has(id));

  const placed: Placed[] = [];
  const core = dated(CORE_STEP.pack);
  const coreScenarios = scenariosOf(CORE_STEP.scenariosOf);
  const coreHome = products.find((product) => product.name === CORE_STEP.scenariosOf)?.home ?? "";
  if (coreScenarios.length > 0) {
    placed.push({
      step: { id: CORE_STEP.id, name: CORE_STEP.name, product: CORE_STEP.product, released: core.date, campaign: coreHome, scenarios: coreScenarios, packs: withCards.has(CORE_STEP.pack) ? [CORE_STEP.pack] : [], optional: false, saga: false },
      sort: [core.date, core.pack.cycle_position, core.pack.position],
    });
  }
  for (const product of products) {
    if (product.name === CORE_STEP.scenariosOf || product.campaignExpansion || product.home === null) continue;
    const scenarios = scenariosOf(product.name);
    if (scenarios.length === 0) continue;
    const [first] = packsOf(product);
    if (first === undefined) throw new Error(`progression: ${product.name} names no pack`);
    const { date, pack } = dated(first);
    const home = campaignOf(product.home);
    placed.push({
      step: {
        id: slug(product.name),
        name: product.name,
        product: product.name,
        released: date,
        campaign: product.home,
        scenarios,
        packs: packsOf(product).filter((code) => withCards.has(code)),
        optional: home.group === "standalone",
        saga: home.group === "saga" && product.publisher === undefined,
        ...(product.publisher !== undefined ? { origin: { publisher: product.publisher } } : {}),
      },
      sort: [date, pack.cycle_position, pack.position],
    });
  }
  const order = (left: Placed, right: Placed): number => left.sort[0].localeCompare(right.sort[0]) || left.sort[1] - right.sort[1] || left.sort[2] - right.sort[2];
  const official = placed.filter(({ step }) => step.origin === undefined).sort(order);
  const fanMade = placed.filter(({ step }) => step.origin !== undefined).sort(order);
  const steps = [...official, ...fanMade].map(({ step }) => step);

  const ids = steps.map((step) => step.id);
  const repeated = ids.filter((id, at) => ids.indexOf(id) !== at);
  if (repeated.length > 0) throw new Error(`progression: step ids repeat: ${repeated.join(", ")}`);
  const inSteps = new Set(steps.flatMap((step) => step.packs));
  const stale = Object.keys(UNPLACED_REASONS).filter((code) => inSteps.has(code) || !input.knownPacks.includes(code));
  if (stale.length > 0) throw new Error(`progression: scripts/data/progression.ts lists a reason for ${stale.join(", ")}, which a step holds or the data does not have`);
  const unplaced = input.knownPacks
    .filter((code) => !inSteps.has(code))
    .map((code) => ({ pack: code, reason: UNPLACED_REASONS[code] ?? (withCards.has(code) ? "" : UNPLACED_NO_CARDS) }));
  const unexplained = unplaced.filter((entry) => entry.reason === "").map((entry) => entry.pack);
  if (unexplained.length > 0) throw new Error(`progression: the packs ${unexplained.join(", ")} hold deck-legal cards and are in no step: place them or give a reason in scripts/data/progression.ts`);
  return { id: "original", name: "Original release order", steps, unplaced };
}

/**
 * The Nightmare release steps beside a path's steps, in date order. A step takes its campaign and its saga flag from the ordinary step that holds its quests, so a list files it there and the
 * Saga Expansions switch covers it. Every Nightmare deck of a built scenario must be in exactly one release.
 */
export function nightmareSteps(
  steps: readonly ProgressionStep[],
  releases: readonly NightmareRelease[] = NIGHTMARE_RELEASES,
  decks: readonly string[] = NIGHTMARE_DECKS.flatMap((deck) => (deck.scenario === undefined ? [] : [deck.scenario])),
): ProgressionStep[] {
  const times = (id: string): number => releases.flatMap((release) => release.scenarios).filter((one) => one === id).length;
  const misplaced = decks.filter((id) => times(id) !== 1);
  if (misplaced.length > 0) throw new Error(`progression: the Nightmare decks of ${misplaced.join(", ")} are in no release or in two (scripts/data/nightmare-releases.ts)`);
  const ids = [...steps.map((step) => step.id), ...releases.map((release) => release.id)];
  const repeated = ids.filter((id, at) => ids.indexOf(id) !== at);
  if (repeated.length > 0) throw new Error(`progression: step ids repeat: ${repeated.join(", ")}`);
  return [...releases]
    .sort((left, right) => left.released.localeCompare(right.released))
    .map(({ id, name, released, scenarios }) => {
      const homes = scenarios.map((scenario) => steps.find((step) => step.scenarios.includes(scenario)));
      const [home] = homes;
      if (home === undefined || homes.some((other) => other === undefined || other.campaign !== home.campaign || other.saga !== home.saga)) {
        throw new Error(`progression: the quests of ${id} are not steps of one campaign or cycle`);
      }
      return { id, name, product: name, released, campaign: home.campaign, scenarios: [...scenarios], packs: [], optional: true, saga: home.saga, nightmare: true };
    });
}

export function buildProgression(input: ProgressionInputs): ProgressionSource[] {
  const path = buildOriginalPath(input);
  return progressionSchema.parse([{ ...path, nightmare: nightmareSteps(path.steps) }]);
}

export function renderProgression(paths: readonly ProgressionPath[]): string {
  return `${JSON.stringify(paths, null, 2)}\n`;
}
