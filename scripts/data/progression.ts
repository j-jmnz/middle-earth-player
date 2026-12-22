// data/progression.json: the paths of a progression (docs/brief.md, Progression), built offline from RingsDB's pack dates (data/raw/ringsdb/packs.json),
// the products of scripts/data/product-defs.ts with their scenarios (scripts/data/campaign-defs.ts) and the cards (a pack with a deck-legal card gives
// the step player cards).
import type { Card } from "../../src/catalog/card-facts.ts";
import type { RingsDbPack } from "../../src/catalog/boundary.ts";
import type { CampaignData } from "../../src/catalog/scenario-data.ts";
import { progressionSchema, type ProgressionPath, type ProgressionStep } from "../../src/campaign/progression/schema.ts";
import { CAMPAIGNS, type CampaignDef } from "./campaign-defs.ts";
import type { Overrides } from "./normalize/cards.ts";
import { PRODUCTS, type ProductDef } from "./product-defs.ts";
import { REPACKAGED_RELEASES, type RepackagedRelease } from "./repackaged-releases.ts";

// The 2011 Core Set is the first step of the original path. The sources hold its three quests under the Revised Core Set, which prints the same ones.
const CORE_STEP = { id: "core-set", name: "Core Set", product: "Core Set", pack: "Core", scenariosOf: "Revised Core Set" } as const;

// Why a pack with deck-legal cards is in no step of a path. A pack with none (a print-on-demand scenario, a Campaign Expansion) needs no entry
// (`UNPLACED_NO_CARDS`). A pack in a path's list that a step holds, or one that is not in the data, fails the build, so an entry cannot outlive its reason.
const UNBUILT = "A fan-made pack whose scenario the app does not build: the pack gives player cards only.";
const UNPLACED_FAN_MADE: Readonly<Record<string, string>> = { TSR: UNBUILT, SNiB: UNBUILT, FitD: UNBUILT, TBP: UNBUILT };
const STARTER_DECK = "A Starter Deck of the revised line, which the original path does not hold.";
const UNPLACED_ORIGINAL: Readonly<Record<string, string>> = {
  RevCore: "The Revised Core Set reprints the Core Set, which the original path holds.",
  DoD: STARTER_DECK,
  EoL: STARTER_DECK,
  DoG: STARTER_DECK,
  RoR: STARTER_DECK,
  Starter: "The Two-Player Limited Edition Starter is a reprint box of Core Set cards, and the original path holds the Core Set.",
  ...UNPLACED_FAN_MADE,
};
const UNPLACED_REPACKAGED: Readonly<Record<string, string>> = {
  Core: "The Core Set holds the player cards of the Revised Core Set, the first step of the repackaged path.",
  Starter: "The Two-Player Limited Edition Starter is a reprint box of Core Set cards, and the repackaged path holds the Revised Core Set.",
  ...UNPLACED_FAN_MADE,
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

// The packs that print a deck-legal card: the ones that give a step player cards.
const packsWithCards = (cards: ProgressionInputs["cards"]): ReadonlySet<string> => new Set(cards.filter((card) => card.deckLegal).flatMap((card) => card.printings.map((printing) => printing.pack)));

// A product's quests in printed order, across every campaign that lists it (The Dark of Mirkwood is in two), those the app builds.
function builtScenariosOf(campaigns: ProgressionInputs["campaigns"]): (product: string) => string[] {
  const built = new Set(campaigns.flatMap((campaign) => campaign.scenarios));
  return (name) => [...new Set(CAMPAIGNS.flatMap((campaign) => campaign.scenarios.filter((scenario) => scenario.product === name).map((scenario) => scenario.id)))].filter((id) => built.has(id));
}

// The path of these steps with the packs none of them holds, each with its reason. A repeated step id, a stale reason and a pack of deck-legal cards with no reason fail the build.
function pathOf(id: string, name: string, steps: ProgressionStep[], reasons: Readonly<Record<string, string>>, knownPacks: readonly string[], withCards: ReadonlySet<string>): ProgressionPath {
  const ids = steps.map((step) => step.id);
  const repeated = ids.filter((one, at) => ids.indexOf(one) !== at);
  if (repeated.length > 0) throw new Error(`progression: step ids repeat in ${id}: ${repeated.join(", ")}`);
  const inSteps = new Set(steps.flatMap((step) => step.packs));
  const stale = Object.keys(reasons).filter((code) => inSteps.has(code) || !knownPacks.includes(code));
  if (stale.length > 0) throw new Error(`progression: scripts/data/progression.ts lists a reason for ${stale.join(", ")}, which a step of ${id} holds or the data does not have`);
  const unplaced = knownPacks.filter((code) => !inSteps.has(code)).map((code) => ({ pack: code, reason: reasons[code] ?? (withCards.has(code) ? "" : UNPLACED_NO_CARDS) }));
  const unexplained = unplaced.filter((entry) => entry.reason === "").map((entry) => entry.pack);
  if (unexplained.length > 0) throw new Error(`progression: the packs ${unexplained.join(", ")} hold deck-legal cards and are in no step of ${id}: place them or give a reason in scripts/data/progression.ts`);
  return { id, name, steps, unplaced };
}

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
  const withCards = packsWithCards(input.cards);
  const scenariosOf = builtScenariosOf(input.campaigns);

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
  return pathOf("original", "Original release order", steps, UNPLACED_ORIGINAL, input.knownPacks, withCards);
}

// The repackaged release order: the repackaged products at their release dates (scripts/data/repackaged-releases.ts), then every step of the original path whose quests no box of them reprints,
// in the original order. A box of player cards alone has no quest, so it is no step: its packs wait for the next step every progression has (not an optional one, not a Saga Expansion).
export function buildRepackagedPath(input: ProgressionInputs, original: ProgressionPath, releases: readonly RepackagedRelease[] = REPACKAGED_RELEASES, products: readonly ProductDef[] = PRODUCTS): ProgressionPath {
  const withCards = packsWithCards(input.cards);
  const scenariosOf = builtScenariosOf(input.campaigns);
  const productOf = (name: string): ProductDef => {
    const found = products.find((product) => product.name === name);
    if (found === undefined) throw new Error(`progression: scripts/data/repackaged-releases.ts names ${name}, which scripts/data/product-defs.ts does not hold`);
    return found;
  };
  const steps: ProgressionStep[] = [];
  let waiting: string[] = [];
  for (const release of [...releases].sort((left, right) => left.released.localeCompare(right.released))) {
    const packs = [...(release.packs ?? []), ...release.cardsOf.flatMap((name) => packsOf(productOf(name)))].filter((code) => withCards.has(code));
    const scenarios = release.questsOf.flatMap(scenariosOf);
    if (release.step === undefined || scenarios.length === 0) {
      waiting.push(...packs);
      continue;
    }
    const home = productOf(release.questsOf[0] ?? "").home;
    if (home === null) throw new Error(`progression: ${release.name} belongs to no campaign`);
    const { group } = campaignOf(home);
    const always = group !== "standalone" && group !== "saga";
    steps.push({ ...release.step, product: release.name, released: release.released, campaign: home, scenarios, packs: always ? [...waiting, ...packs] : packs, optional: group === "standalone", saga: group === "saga" });
    if (always) waiting = [];
  }
  if (waiting.length > 0) throw new Error(`progression: no step of the repackaged path takes the packs ${waiting.join(", ")}`);
  const held = new Set(steps.flatMap((step) => step.scenarios));
  const rest = original.steps.filter((step) => !step.scenarios.some((id) => held.has(id)));
  return pathOf("repackaged", "Repackaged release order", [...steps, ...rest], UNPLACED_REPACKAGED, input.knownPacks, withCards);
}

// The first path is the one a new progression starts with.
export function buildProgression(input: ProgressionInputs): ProgressionPath[] {
  const original = buildOriginalPath(input);
  return progressionSchema.parse([original, buildRepackagedPath(input, original)]);
}

export function renderProgression(paths: readonly ProgressionPath[]): string {
  return `${JSON.stringify(paths, null, 2)}\n`;
}
