// The cards the Cards tab's Encounter cards view lists, read from catalog.db once per database handle: every card that is not a deck-legal
// player card (encounter and quest cards, the Nightmare decks, campaign cards, boons, burdens, treasures; the Messenger of the King's heroes are read but listed by the pool),
// with only the columns a row or a grid cell reads, and the trees built from them on first use. Where the screens show fan-made content (data/fan-made.ts, `fanMadeShown`),
// the fan-made sets' cards are read too and each fan-made set is a product of its own after the official ones; the briefing's Encounter cards read the same tree. The catalog
// is read-only while the app runs, so an entry never goes stale; a WeakMap frees it with the handle (the same rule as pool/cache.ts).
import { and, asc, eq, isNotNull, isNull } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { campaigns, cards, packs } from "../../catalog/schema";
import { collectionSets } from "../collection/sets";
import { printedScenarioName } from "../../campaign/printed-name";
import { campaignOf, listedCampaignIds, scenarioOf } from "../data/campaign-data";
import { FAN_MADE, fanMadeShown, setName } from "../data/fan-made";
import { campaignTree, type CampaignTree } from "./campaign-tree";
import { placementCopies, type EasyCopies, type GroupRow } from "./group-types";
import { scenarioCards, type ScenarioCards } from "./scenario-group";
import { scenarioTree, type ScenarioTree } from "./scenario-tree";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

const columns = {
  code: cards.code,
  name: cards.name,
  typeCode: cards.typeCode,
  typeName: cards.typeName,
  packCode: cards.packCode,
  packCodes: cards.packCodes,
  position: cards.position,
  encounterSet: cards.encounterSet,
  quantity: cards.quantity,
  stage: cards.stage,
  questPoints: cards.quest,
  campaignKind: cards.campaignKind,
  burdenSet: cards.burdenSet,
  campaignId: cards.campaignId,
  imagesrc: cards.imagesrc,
};

/** The rows of every card that is not deck-legal, in code order: the official ones, and the fan-made ones (with an origin) when `fanMade` is true. An empty set name (Hard Mode, Mendor, The One Ring's printings) is no set. */
export function readGroupRows<TRun>(catalog: Db<TRun>, fanMade: boolean): readonly GroupRow[] {
  return catalog
    .select(columns)
    .from(cards)
    .where(fanMade ? eq(cards.deckLegal, false) : and(eq(cards.deckLegal, false), isNull(cards.origin)))
    .orderBy(asc(cards.code))
    .all()
    .map((row) => (row.encounterSet === "" ? { ...row, encounterSet: null } : row));
}

export type ScenarioFacts = {
  /** The scenario that gives each boon and burden: the scenario whose campaign card places the card (`campaignPlaced`), by card code. */
  givenBy: ReadonlyMap<string, string>;
  /** The copies each card deals in Normal and in Easy Mode, from the scenario files; a card two scenarios count differently is left out. */
  easy: ReadonlyMap<string, EasyCopies>;
};

/** What the built scenarios' files say of the cards: where a boon or burden comes from, and the Easy Mode counts (the catalog has neither). `fanMade` adds the fan-made scenarios. */
export function scenarioFacts(fanMade = false): ScenarioFacts {
  const givenBy = new Map<string, string>();
  const easy = new Map<string, EasyCopies>();
  const conflicting = new Set<string>();
  for (const id of fanMade ? [...listedCampaignIds(), ...listedCampaignIds("Fan-made")] : listedCampaignIds()) {
    for (const scenarioId of campaignOf(id)?.scenarios ?? []) {
      const scenario = scenarioOf(scenarioId);
      if (!scenario) continue;
      for (const code of scenario.campaignPlaced) if (!givenBy.has(code)) givenBy.set(code, printedScenarioName(scenario.name));
      const counts = placementCopies(scenario.cards);
      for (const [code, found] of counts) {
        const known = easy.get(code);
        if (!known) easy.set(code, found);
        else if (known.normal !== found.normal || known.easy !== found.easy) conflicting.add(code);
      }
    }
  }
  for (const code of conflicting) easy.delete(code);
  return { givenBy, easy };
}

export type GroupData = {
  rows: readonly GroupRow[];
  scenario: () => ScenarioTree;
  campaign: () => CampaignTree;
  /** One scenario's cards by its id (scenario-group.ts), with its printed name; null for an id no scenario file has. */
  scenarioCards: (id: string) => ScenarioGroup | null;
};

export type ScenarioGroup = { name: string; cards: ScenarioCards };

const groups = { official: new WeakMap<object, GroupData>(), both: new WeakMap<object, GroupData>() };

/** A fan-made set as a product of the Encounter cards view: one pack, named as the Collection names the set, with the mark's word. */
export function fanMadeProducts(packRows: readonly { code: string; name: string }[]): { id: string; title: string; packs: readonly string[] }[] {
  return packRows.map((pack) => ({ id: `fan-made-${pack.code.toLowerCase()}`, title: `${setName(pack.name)} · ${FAN_MADE}`, packs: [pack.code] }));
}

function build<TRun>(catalog: Db<TRun>, fanMade: boolean): GroupData {
  const rows = readGroupRows(catalog, fanMade);
  let scenario: ScenarioTree | null = null;
  let campaign: CampaignTree | null = null;
  let packRows: { code: string; name: string }[] | null = null;
  let byCode: ReadonlyMap<string, GroupRow> | null = null;
  const scenarios = new Map<string, ScenarioGroup | null>();
  let scenarioFactsRead: ScenarioFacts | null = null;
  const facts = () => (scenarioFactsRead ??= scenarioFacts(fanMade));
  // A fan-made pack is named as the Collection names its set, without the publisher's prefix.
  const packList = () =>
    (packRows ??= catalog
      .select({ code: packs.code, name: packs.name, origin: packs.origin })
      .from(packs)
      .where(fanMade ? undefined : isNull(packs.origin))
      .all()
      .map((pack) => ({ code: pack.code, name: pack.origin === null ? pack.name : setName(pack.name) })));
  const fanPacks = () => (fanMade ? catalog.select({ code: packs.code, name: packs.name }).from(packs).where(isNotNull(packs.origin)).orderBy(asc(packs.cyclePosition), asc(packs.position)).all() : []);
  let products: readonly { id: string; title: string; packs: readonly string[] }[] | null = null;
  const productList = () => (products ??= [...collectionSets(), ...fanMadeProducts(fanPacks())]);
  const data: GroupData = {
    rows,
    scenario: () => (scenario ??= scenarioTree(rows, productList(), packList(), facts().easy)),
    campaign: () =>
      (campaign ??= campaignTree(
        rows,
        catalog.select({ id: campaigns.id, name: campaigns.name, kind: campaigns.kind, position: campaigns.position }).from(campaigns).where(fanMade ? undefined : isNull(campaigns.origin)).all(),
        productList(),
        packList(),
        facts().givenBy,
      )),
    scenarioCards: (id) => {
      if (!scenarios.has(id)) {
        const scenario = scenarioOf(id);
        byCode ??= new Map(rows.map((row) => [row.code, row]));
        scenarios.set(id, scenario ? { name: printedScenarioName(scenario.name), cards: scenarioCards(scenario, byCode) } : null);
      }
      return scenarios.get(id) ?? null;
    },
  };
  return data;
}

/** The group data of this catalog, read on the first call: with the fan-made sets where the screens show them. */
export function groupDataOf<TRun>(catalog: Db<TRun>, fanMade: boolean = fanMadeShown()): GroupData {
  const held = fanMade ? groups.both : groups.official;
  let found = held.get(catalog);
  if (!found) {
    found = build(catalog, fanMade);
    held.set(catalog, found);
  }
  return found;
}
