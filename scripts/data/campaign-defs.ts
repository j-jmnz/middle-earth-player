// The campaigns the pipeline builds, one definition each. No source names a campaign: Hall of Beorn groups scenarios
// under products, and the booklets say which scenarios make a campaign. The definition is the hand-checked mapping.
//
// A scenario file belongs to the scenario, not to a campaign: The Oath and The Caves of Nibin-Dûm are in both
// `mirkwood-paths` (parts 4 and 5, tdom.mirkwood-paths) and `the-dark-of-mirkwood` (parts 1 and 2, tdom.mini-campaign).

import type { CampaignGroup } from "../../src/catalog/campaign-groups.ts";
import type { PublisherId } from "../../src/catalog/publishers.ts";
import type { Pile } from "../../src/catalog/scenario-data.ts";
import { CYCLE_DEFS } from "./cycle-defs.ts";
import { AACE, DCCE, EMCE, PRODUCTS, productOf } from "./product-defs.ts";


export type ScenarioDef = {
  // The file name: data/scenarios/<id>.json.
  id: string;
  // The Hall of Beorn product whose Scenarios.json lists it, which is also the printing its cards come from.
  product: string;
  // Hall of Beorn's title of the scenario where its slug is not the id (ALeP's The Hobbit, `alep-the-hobbit`, is Hall of Beorn's "The Hobbit": the official saga keeps `the-hobbit`).
  hobTitle?: string;
  // The rules span (data/rules/index.json) that prints its encounter-deck paragraph. A campaign scenario names it; a cycle scenario's rules source is
  // the quest card's printed Setup (no booklet prints it) unless an Adventure Pack's rules insert is pinned (docs/brief.md, Data sources).
  setupSpan?: string;
  // DragnCards' 2011 core decks and Limited Collector's Edition decks (`Q01.1`, `E01.1`), where a deck of the same cards exists
  // for a box that has no load list of its own: the cross-check compares the built piles with them, copy counts only.
  crossCheck?: { normal: string; easy: string };
  // The DragnCards decks that load the scenario (`Q06.1`, `E06.1`), for a `load: "dragncards"` box whose decks are not the numbered
  // `Q0C` list of the Fellowship boxes. The deck's label must be the scenario's title, or `label` where DragnCards prefixes the mode
  // (The Siege of Annúminas' Q99.08 is "Standard The Siege of Annúminas", its Epic mode Q99.09).
  deck?: { normal: string; easy: string; label?: string };
  // The title of the mode card whose printed Setup runs before the quest card's (The Siege of Annúminas' "Standard Game Mode"): the build reads its Setup sentences with the quest card's.
  modeCard?: string;
  // The title of the mode card the Easy difficulty deals instead (The Hunt for the Dreadnaught's "Easy Mode"); its Setup is not read with the quest card's, the engine runs its records.
  easyModeCard?: string;
  // The encounter sets of a kit whose Hall of Beorn scenario file lists none of them (The Wizard's Quest: its quest card names one set, the 14 sets of its encounter cards are in the box): the sets the load list deals, in booklet order.
  encounterSets?: readonly string[];
  // The product whose campaign card, boons and burdens the scenario deals when it is not `product` (the Dream-chaser Campaign Expansion
  // reprints the nine scenarios of seven boxes and holds every campaign card).
  campaignProduct?: string;
  // The piles of the DragnCards load groups this scenario's deck uses beyond the common ones (sharedQuestDeck, sharedEncounterDeck,
  // sharedStagingArea, sharedActiveLocation, sharedSetAside): `sharedEncounterDeck2` is a different deck in each Dream-chaser scenario. `campaign` is a group the scenario's rules deal, not its Setup (The Mirror of Galadriel's boons, earned and put into play by stage 1B).
  groups?: Readonly<Record<string, Pile | "campaign">>;
  // The encounter sets of the product that a module objective's Setup searches for (The Mirror of Galadriel's Gondor and Sauron sets): the load list does not deal them, so the build sets every card of them aside.
  moduleSets?: readonly string[];
  // Cards of another product that the scenario's own rules deal in the piles named (The Mirror of Galadriel 2's objectives: its Wave objectives lie in the encounter deck as Set 1's do, its Scenario, Villain and Easy Mode objectives are set aside): the load list does not name them, so the build adds them, the copies the pack holds, in both decks.
  addedCards?: Readonly<Record<string, readonly string[]>>;
  // A two-sided card the Setup has the first player take control of is dealt on the side the Setup names (Ered Mithrin's Haldan, loaded as
  // Woodmen Village and flipped by DragnCards' postLoadActionList), where the load list's side is not the one in play.
  takeControlFaceup?: boolean;
  // The load list files a double-sided card of the scenario as one guid with a row for each side (Gollum / Sméagol of The Passage of the
  // Marshes and Shelob's Lair): the two sides are two catalog cards, `back` of one placement (`Loaded.placements`), as with `deck` scenarios.
  sidedLoad?: boolean;
  // The load list sets the saga start aside instead of putting it in player 1's play area (Mount Doom: the Ring-bearer Frodo Baggins and The One Ring in the set-aside group): they are
  // `ScenarioData.sagaStart`, as in the scenarios whose load list names them in play (mec113.setting-up-the-game).
  sagaStartAside?: boolean;
  // The treasure cards a deck may add at this scenario's Setup (The Hobbit: the sets of the earlier scenarios that discover treasure, hob.treasure-ohauh, hob.treasure-otd),
  // recorded as ScenarioData.treasures. The insert prints the sets as icons; each is the treasure of one scenario of the cycle (src/campaign/loadout.ts, `treasures`).
  treasures?: readonly string[];
};


type CampaignBase = {
  id: string;
  name: string;
  // A fan-made campaign or cycle names its publisher's id (src/catalog/publishers.ts); the build writes it as `origin` on the campaign, and every product it uses
  // names the same one (normalize/origin.ts, publisherProblems). Absent on an official campaign.
  publisher?: PublisherId;
  // Hall of Beorn products the campaign's cards (campaign cards, boons, burdens) are looked up in.
  products: readonly string[];
  // In play order. A scenario another campaign also lists is built once.
  scenarios: readonly ScenarioDef[];
  // A saga campaign carries the Ring-bearer and the Fellowship rules (the three saga boxes).
  saga: boolean;
  // The US release of the product that first printed the campaign's scenarios (hallofgondor.com/release-dates), not of the RCO box that
  // reprints them: the hubs list each group in this order (a saga box at the Fellowship's, LORD_OF_THE_RINGS_SAGA; user report, issue #414).
  released: string;
  // The Scenarios tab's group (src/screens/data/campaign-data.ts, BOXES): the core set, the cycles and their campaign expansions; the
  // Hobbit and Lord of the Rings sagas; the standalone scenario packs. The hubs list the groups in this order (CAMPAIGN_GROUPS).
  group: CampaignGroup;
  // A campaign whose campaign cards award XP, which the players spend on the log's scalable and upgradable cards (Dream-chaser only).
  xp?: boolean;
  // Where the scan-read ledger for this campaign lives (data/printed/<ledger>.json).
  ledger: string;
  // The campaign file carries the booklet's two starter decklists (the Fellowship only; data/starter-decks.json).
  starterDecks?: boolean;
  // The campaign's cards reuse titles of an earlier saga box (The Two Towers' and The Return of the King's Aragorn, Frodo Baggins and The One Ring): a card name in a record of the
  // campaign is a card of the campaign (scripts/data/effects/generate.ts), and no other campaign's record reads those cards, so an earlier box's records stay as they were.
  ownTitles?: boolean;
};

// A campaign opens a booklet (src/screens/booklets/books.ts) and the rules document it is, and deals a campaign card for each scenario.
type PlayedCampaignDef = CampaignBase & { kind?: "campaign"; bookletId: string; bookletDoc: string };
// A cycle (Shadows of Mirkwood) has no Campaign Mode: no campaign card, no booklet of its own, and its scenarios are played standalone. It names a booklet only
// where its Adventure Packs' rules inserts are pinned (docs/brief.md, Data sources).
// `later` names the Hall of Beorn products whose scenarios the cycle lists and the app has not built yet: the cycle's file carries their titles, which the hubs show under
// Coming later. Each moves to `products` and `scenarios` as it is built.
type CycleDef = CampaignBase & { kind: "cycle"; bookletId?: string; bookletDoc?: string; later?: readonly string[] };
export type CampaignDef = PlayedCampaignDef | CycleDef;

const OATH: ScenarioDef = { id: "the-oath", product: "The Dark of Mirkwood", setupSpan: "tdom.setup-the-oath", crossCheck: { normal: "Q00.01B", easy: "E00.01B" } };
const CAVES: ScenarioDef = { id: "the-caves-of-nibin-dum", product: "The Dark of Mirkwood", setupSpan: "tdom.setup-the-caves-of-nibin-dum", crossCheck: { normal: "Q00.02B", easy: "E00.02B" } };

// A Dream-chaser scenario: its box, the Campaign Expansion's campaign card, and the DragnCards decks (Q06.n / E06.n).
function dreamChaser(n: number, id: string, product: string, groups: Readonly<Record<string, Pile>> = {}): ScenarioDef {
  return { id, product, campaignProduct: DCCE, setupSpan: `dcce.setup-${id}`, deck: { normal: `Q06.${n}`, easy: `E06.${n}` }, groups };
}

// An Ered Mithrin scenario: its box, the Campaign Expansion's campaign card, and the DragnCards decks (Q08.n / E08.n).
function eredMithrin(n: number, id: string, product: string, groups: Readonly<Record<string, Pile>> = {}): ScenarioDef {
  return { id, product, campaignProduct: EMCE, setupSpan: `emce.setup-${id}`, deck: { normal: `Q08.${n}`, easy: `E08.${n}` }, groups, takeControlFaceup: true };
}

// An Angmar Awakened scenario: its box, the Campaign Expansion's campaign card, and the DragnCards decks (Q05.n / E05.n).
function angmarAwakened(n: number, id: string, product: string, groups: Readonly<Record<string, Pile>> = {}): ScenarioDef {
  return { id, product, campaignProduct: AACE, setupSpan: `mec108.setup-${id}`, deck: { normal: `Q05.${n}`, easy: `E05.${n}` }, groups };
}

// A saga scenario (The Two Towers, The Return of the King): its box's product, the quest card's setup span in the saga's booklet (`mec112`, `mec113`) and, where the Setup
// deals an encounter set into a deck of its own, the pile of the DragnCards load group (`Q0C.<n>`'s sharedEncounterDeck2). The DragnCards Normal and Easy decks are found by
// the title, as the Fellowship's are.
function sagaScenario(doc: string, id: string, product: string, extra: Partial<ScenarioDef> = {}): ScenarioDef {
  return { id, product, setupSpan: `${doc}.setup-${id}`, ...extra };
}
const twoTowers = (id: string, product: string, extra: Partial<ScenarioDef> = {}): ScenarioDef => sagaScenario("mec112", id, product, extra);
const returnOfTheKing = (id: string, product: string, extra: Partial<ScenarioDef> = {}): ScenarioDef => sagaScenario("mec113", id, product, extra);

// The three saga boxes of The Lord of the Rings, in book order. Every list keeps them together, placed by the Fellowship's release
// (scripts/data/normalize/campaigns.ts, positions).
export const LORD_OF_THE_RINGS_SAGA: readonly string[] = ["fellowship-of-the-ring", "the-two-towers", "the-return-of-the-king"];

export const CAMPAIGNS: readonly CampaignDef[] = [
  {
    id: "fellowship-of-the-ring",
    name: "Fellowship of the Ring",
    released: "2013-09-20",
    group: "saga",
    products: ["The Black Riders", "The Road Darkens"],
    scenarios: [
      { id: "a-shadow-of-the-past", product: "The Black Riders", setupSpan: "mec109.setup-a-shadow-of-the-past" },
      { id: "a-knife-in-the-dark", product: "The Black Riders", setupSpan: "mec109.setup-a-knife-in-the-dark" },
      { id: "flight-to-the-ford", product: "The Black Riders", setupSpan: "mec109.setup-flight-to-the-ford" },
      { id: "the-ring-goes-south", product: "The Road Darkens", setupSpan: "mec109.setup-the-ring-goes-south" },
      { id: "journey-in-the-dark", product: "The Road Darkens", setupSpan: "mec109.setup-journey-in-the-dark" },
      { id: "breaking-of-the-fellowship", product: "The Road Darkens", setupSpan: "mec109.setup-breaking-of-the-fellowship" },
    ],
    bookletId: "fellowship-of-the-ring",
    bookletDoc: "mec109",
    saga: true,
    ledger: "fellowship-of-the-ring",
    starterDecks: true,
  },
  {
    id: "mirkwood-paths",
    name: "Mirkwood Paths",
    released: "2011-04-20",
    group: "cycle",
    products: ["Revised Core Set", "The Dark of Mirkwood"],
    scenarios: [
      { id: "passage-through-mirkwood", product: "Revised Core Set", setupSpan: "ltp.setup-passage-through-mirkwood", crossCheck: { normal: "Q01.1", easy: "E01.1" } },
      { id: "journey-along-the-anduin", product: "Revised Core Set", setupSpan: "ltp.setup-journey-along-the-anduin", crossCheck: { normal: "Q01.2", easy: "E01.2" } },
      { id: "escape-from-dol-guldur", product: "Revised Core Set", setupSpan: "ltp.setup-escape-from-dol-guldur", crossCheck: { normal: "Q01.3", easy: "E01.3" } },
      OATH,
      CAVES,
    ],
    bookletId: "learn-to-play",
    bookletDoc: "learn-to-play",
    saga: false,
    ledger: "mirkwood-paths",
  },
  {
    id: "the-dark-of-mirkwood",
    name: "The Dark of Mirkwood",
    released: "2018-08-28",
    group: "standalone",
    products: ["The Dark of Mirkwood"],
    scenarios: [
      OATH,
      CAVES,
    ],
    bookletId: "the-dark-of-mirkwood",
    bookletDoc: "tdom",
    saga: false,
    ledger: "mirkwood-paths",
  },
  {
    id: "dream-chaser",
    name: "Dream-chaser",
    released: "2016-02-11",
    group: "cycle",
    products: ["The Grey Havens", "Flight of the Stormcaller", "The Thing in the Depths", "Temple of the Deceived", "The Drowned Ruins", "A Storm on Cobas Haven", "The City of Corsairs", DCCE],
    scenarios: [
      dreamChaser(1, "voyage-across-belegaer", "The Grey Havens", { sharedEncounterDeck2: "corsairDeck" }),
      dreamChaser(2, "the-fate-of-numenor", "The Grey Havens", { sharedEncounterDeck2: "unchartedDeck" }),
      dreamChaser(3, "raid-on-the-grey-havens", "The Grey Havens"),
      dreamChaser(4, "flight-of-the-stormcaller", "Flight of the Stormcaller", { sharedEncounterDeck2: "corsairDeck", sharedQuestDeck2: "stormcallerQuests" }),
      dreamChaser(5, "the-thing-in-the-depths", "The Thing in the Depths", { sharedEncounterDeck2: "encounterDeck2" }),
      dreamChaser(6, "temple-of-the-deceived", "Temple of the Deceived", { sharedEncounterDeck2: "islandMap" }),
      dreamChaser(7, "the-drowned-ruins", "The Drowned Ruins", { sharedEncounterDeck2: "grottoDeck", player1Play1: "setAside" }),
      dreamChaser(8, "a-storm-on-cobas-haven", "A Storm on Cobas Haven", { sharedEncounterDeck2: "corsairDeck" }),
      dreamChaser(9, "the-city-of-corsairs", "The City of Corsairs", { sharedEncounterDeck2: "corsairDeck", sharedEncounterDeck3: "encounterDeck2" }),
    ],
    bookletId: "dream-chaser",
    bookletDoc: "dcce",
    saga: false,
    xp: true,
    ledger: "dream-chaser",
  },
  {
    id: "ered-mithrin",
    name: "Ered Mithrin",
    released: "2018-06-14",
    group: "cycle",
    products: ["The Wilds of Rhovanion", "The Withered Heath", "Roam Across Rhovanion", "Fire in the Night", "The Ghost of Framsburg", "Mount Gundabad", "The Fate of Wilderland", EMCE],
    scenarios: [
      eredMithrin(1, "journey-up-the-anduin", "The Wilds of Rhovanion", { sharedEncounterDeck2: "evilCreaturesDeck" }),
      eredMithrin(2, "lost-in-mirkwood", "The Wilds of Rhovanion", { sharedEncounterDeck2: "spidersDeck", sharedEncounterDeck3: "orcsDeck", player1Play1: "setAside" }),
      eredMithrin(3, "the-kings-quest", "The Wilds of Rhovanion", { sharedEncounterDeck2: "cavesDeck" }),
      eredMithrin(4, "the-withered-heath", "The Withered Heath", { sharedEncounterDeck2: "cavesDeck" }),
      eredMithrin(5, "roam-across-rhovanion", "Roam Across Rhovanion"),
      eredMithrin(6, "fire-in-the-night", "Fire in the Night", { sharedEncounterDeck2: "sideQuestDeck" }),
      eredMithrin(7, "the-ghost-of-framsburg", "The Ghost of Framsburg"),
      eredMithrin(8, "mount-gundabad", "Mount Gundabad", { sharedEncounterDeck2: "cavesDeck" }),
      eredMithrin(9, "the-fate-of-wilderland", "The Fate of Wilderland"),
    ],
    bookletId: "ered-mithrin",
    bookletDoc: "emce",
    saga: false,
    ledger: "ered-mithrin",
  },
  {
    id: "angmar-awakened",
    name: "Angmar Awakened",
    released: "2015-04-03",
    group: "cycle",
    products: ["The Lost Realm", "The Wastes of Eriador", "Escape from Mount Gram", "Across the Ettenmoors", "The Treachery of Rhudaur", "The Battle of Carn Dûm", "The Dread Realm", AACE],
    scenarios: [
      angmarAwakened(1, "intruders-in-chetwood", "The Lost Realm", { player1Play1: "setAside" }),
      angmarAwakened(2, "the-weather-hills", "The Lost Realm", { sharedEncounterDeck2: "angmarOrcDeck" }),
      angmarAwakened(3, "deadmens-dike", "The Lost Realm", { player1Play1: "setAside" }),
      angmarAwakened(4, "the-wastes-of-eriador", "The Wastes of Eriador"),
      angmarAwakened(5, "escape-from-mount-gram", "Escape from Mount Gram", { sharedEncounterDeck2: "encounterDeck2" }),
      angmarAwakened(6, "across-the-ettenmoors", "Across the Ettenmoors", { player1Play1: "setAside" }),
      angmarAwakened(7, "the-treachery-of-rhudaur", "The Treachery of Rhudaur", { player1Play1: "setAside" }),
      angmarAwakened(8, "the-battle-of-carn-dum", "The Battle of Carn Dûm"),
      angmarAwakened(9, "the-dread-realm", "The Dread Realm"),
    ],
    bookletId: "angmar-awakened",
    bookletDoc: "mec108",
    saga: false,
    ledger: "angmar-awakened",
  },
  {
    id: "the-two-towers",
    name: "The Two Towers",
    released: "2015-04-23",
    group: "saga",
    products: ["The Treason of Saruman", "The Land of Shadow"],
    scenarios: [
      twoTowers("the-uruk-hai", "The Treason of Saruman"),
      twoTowers("helms-deep", "The Treason of Saruman"),
      twoTowers("the-road-to-isengard", "The Treason of Saruman"),
      twoTowers("the-passage-of-the-marshes", "The Land of Shadow", { sidedLoad: true }),
      twoTowers("journey-to-the-cross-roads", "The Land of Shadow", { groups: { sharedEncounterDeck2: "haradDeck" } }),
      twoTowers("shelobs-lair", "The Land of Shadow", { groups: { sharedEncounterDeck2: "greatSpiderDeck" }, sidedLoad: true, takeControlFaceup: true }),
    ],
    bookletId: "the-two-towers",
    bookletDoc: "mec112",
    saga: true,
    ledger: "the-two-towers",
    ownTitles: true,
  },
  {
    id: "the-return-of-the-king",
    name: "The Return of the King",
    released: "2016-08-04",
    group: "saga",
    products: ["The Flame of the West", "The Mountain of Fire"],
    scenarios: [
      returnOfTheKing("the-passing-of-the-grey-company", "The Flame of the West"),
      returnOfTheKing("the-siege-of-gondor", "The Flame of the West", { sidedLoad: true }),
      returnOfTheKing("the-battle-of-the-pelennor-fields", "The Flame of the West", { sidedLoad: true }),
      returnOfTheKing("the-tower-of-cirith-ungol", "The Mountain of Fire", { sidedLoad: true }),
      returnOfTheKing("the-black-gate-opens", "The Mountain of Fire"),
      returnOfTheKing("mount-doom", "The Mountain of Fire", { sagaStartAside: true }),
    ],
    bookletId: "the-return-of-the-king",
    bookletDoc: "mec113",
    saga: true,
    ledger: "the-return-of-the-king",
    ownTitles: true,
  },
  ...CYCLE_DEFS,
];

// The packs of the products built from Hall of Beorn alone (no twin pack): their boons and burdens have a pool file of their own.
export const HOB_ONLY_PACKS: ReadonlySet<string> = new Set(PRODUCTS.flatMap((product) => (product.twinPack === null ? product.packs : [])));

// Every product a campaign or scenario names is in PRODUCTS.
for (const campaign of CAMPAIGNS) {
  for (const name of campaign.products) productOf(name);
  for (const scenario of campaign.scenarios) productOf(scenario.product);
}

// Every Hall of Beorn product some campaign is built from: what the sync snapshots scenario files for.
// (Hall of Beorn's own name for each: a product lists its scenarios in Scenarios.json under `scenarioProduct` where that differs from the card set.)
export function scenarioProductOf(name: string): string {
  return productOf(name).scenarioProduct ?? name;
}
export const BUILT_SCENARIO_PRODUCTS: ReadonlySet<string> = new Set(CAMPAIGNS.flatMap((campaign) => campaign.products.map(scenarioProductOf)));
// Whether a Scenarios.json entry is one of a product's scenarios: its product is the product's, and where the product names its one title, the title is it.
export function productListsScenario(name: string, entry: { Product: string; Title: string }): boolean {
  const def = productOf(name);
  return (def.scenarioProduct ?? name) === entry.Product && (def.scenarioTitle === undefined || def.scenarioTitle === entry.Title);
}
export function isBuiltScenario(entry: { Product: string; Title: string }): boolean {
  return CAMPAIGNS.some((campaign) => campaign.products.some((name) => productListsScenario(name, entry)));
}

// Hall of Beorn lists a scenario as "Passage Through Mirkwood (Campaign)" when it is the campaign-mode edition of a box
// that also prints a Nightmare or standalone scenario. The suffix is not part of the scenario's name.
export const CAMPAIGN_SUFFIX = / \(Campaign\)$/;

export function scenarioSlug(title: string): string {
  return title
    .replace(CAMPAIGN_SUFFIX, "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// The built scenarios, each once, in the order the campaigns first list them.
export function scenarioDefs(campaigns: readonly CampaignDef[] = CAMPAIGNS): ScenarioDef[] {
  const seen = new Map<string, ScenarioDef>();
  for (const campaign of campaigns) for (const scenario of campaign.scenarios) if (!seen.has(scenario.id)) seen.set(scenario.id, scenario);
  return [...seen.values()];
}
