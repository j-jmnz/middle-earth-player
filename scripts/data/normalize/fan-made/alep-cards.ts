import { PRODUCTS, type ProductDef } from "../../product-defs.ts";
import type { HobCard, HobScenario } from "../../sources/hallofbeorn.ts";
import { titleKey } from "../names.ts";
import type { RawData } from "../load-raw.ts";

// A Long-extended Party's cards (docs/brief.md, Fan-made content): Hall of Beorn's bulk exports hold none of them, so each one is read from the DragnCards `alep` set table of its box as a Hall of Beorn card
// and goes through the same build as every other box. The quest cards are Hall of Beorn's own (its scenario files list them, with their stage numbers, quest points and stage keywords); every other
// card, player cards included, is the DragnCards row (and its other side's row). The text is a candidate only: the printed-text ledger replaces it from the publisher's picture (data/printed).
//
// A card's uuid (DragnCards' `databaseId`, RingsDB's `octgnid`, the Drive picture's file name) is its OctgnGuid; its code is the collector number under the product's prefix
// (overrides.productCodes), the code RingsDB gives the player cards.
type DragnRow = Record<string, string>;
type Raw = Pick<RawData, "dragnSides" | "scenarios"> & Partial<Pick<RawData, "ringsdb">>;

// DragnCards writes a typographic apostrophe in a pack name ("The Shire’s Reckoning"); the product name, RingsDB and Hall of Beorn write a straight one.
const straight = (name: string | undefined): string => (name ?? "").replaceAll("\u2019", "'");

// The type a DragnCards row of the cycle names, as Hall of Beorn names it. A row of another type (a card the sets do not print yet) stops the build instead of being dropped.
const HOB_TYPE: Readonly<Record<string, string>> = {
  Hero: "Hero",
  Ally: "Ally",
  Attachment: "Attachment",
  Event: "Event",
  Contract: "Contract",
  Enemy: "Enemy",
  Location: "Location",
  Treachery: "Treachery",
  Objective: "Objective",
  "Objective Ally": "Objective_Ally",
  "Objective Hero": "Objective_Hero",
  Quest: "Quest",
  // DragnCards' "Side Quest" is the encounter deck's (the player side quests of a later set are typed in their own table, Player Side Quest).
  "Side Quest": "Encounter_Side_Quest",
  "Player Objective": "Player_Objective",
  // A saga scenario's campaign card (The Scouring of the Shire's): the Hall of Beorn type of the campaign cards.
  Campaign: "Campaign",
};

// The twelve cards of The Glittering Caves' encounter set Exploring the Caves are caves, a card type of their own (docs/scenarios/oaths-of-the-rohirrim.md, Vocabulary): the rules sheet's "The Cave Card Type". DragnCards has no such
// type and files them as encounter side quests, so the set names the type.
const CAVE_SET = "Exploring the Caves";

// The ten cards of The Nine are Abroad's set Regions are regions, a card type of their own (the rules sheet's "The Middle-earth Map", docs/scenarios/alep-standalone-scenarios/the-nine-are-abroad.md, Readings): DragnCards files them as encounter
// side quests, which would count as quest cards in play, so the set names the type.
const REGION_SET = "Regions";

// The DragnCards types a player card has (a row of one with no encounter set is a player card).
const PLAYER_ROW_TYPES: ReadonlySet<string> = new Set(["Hero", "Ally", "Attachment", "Event", "Contract", "Player Objective"]);

// The numeric cell of a row ("" and "-" are no value).
const cell = (row: DragnRow, key: string): string | null => (/^\d+$/.test(row[key] ?? "") ? (row[key] as string) : null);

// DragnCards separates the lines of a text box with two spaces.
const linesOf = (text: string | undefined): string => (text ?? "").split(/\s{2,}/).join("\n");

function sideOf(row: DragnRow): HobCard["Front"] {
  const stats: Record<string, string | null> = {};
  for (const [stat, key] of [["EngagementCost", "engagementCost"], ["Threat", "threat"], ["Willpower", "willpower"], ["Attack", "attack"], ["Defense", "defense"], ["HitPoints", "hitPoints"], ["QuestPoints", "questPoints"]] as const) {
    const value = cell(row, key);
    if (value !== null) stats[stat] = value;
  }
  const victory = cell(row, "victoryPoints");
  const keywords = [...(row.keywords ?? "").split(/(?<=\.)\s+/).filter((token) => token !== ""), ...(victory ? [`Victory ${victory}.`] : [])];
  // An attachment prints Restricted in its attach line ("Attach to a Rohan hero. Restricted."), which the keywords cell of its row leaves empty; Hall of Beorn lists it as a keyword.
  if (!keywords.includes("Restricted.") && /^Attach to [^.]*\. Restricted\./.test(row.text ?? "")) keywords.push("Restricted.");
  return {
    Stats: stats,
    Traits: (row.traits ?? "").split(/(?<=\.)\s+/).filter((token) => token !== ""),
    Keywords: keywords,
    Text: [linesOf(row.text)],
    Shadow: row.shadow ? linesOf(row.shadow) : null,
    // No picture address: a fan-made picture is the publisher's pinned file, found through the uuid (printed/fan-made-pins.ts), never a URL of an official source.
    ImagePath: null,
  };
}

// The products whose scenario Hall of Beorn does not list (docs/scenarios/alep-standalone-scenarios.md, Data), with the scenario's title and number in its product: the build gives each a scenario of
// its own whose quest cards are its DragnCards rows and that lists no other card (the load list deals them all), so the cross-checks that need Hall of Beorn's counts have none to compare.
export const UNLISTED_SCENARIOS: Readonly<Record<string, { title: string; number: number }>> = { "The Mirror of Galadriel": { title: "The Mirror of Galadriel", number: 1 }, "The Brandywine Pursuit": { title: "The Brandywine Pursuit", number: 1 } };

/** The scenarios of the products Hall of Beorn lists none for, as Hall of Beorn's scenario file would give them: the quest cards (both sides) from the DragnCards rows, the stage number the rows' `cost` cell. */
export function unlistedScenarios(raw: Pick<RawData, "dragnSides">): HobScenario[] {
  return Object.entries(UNLISTED_SCENARIOS).map(([product, { title, number }]) => {
    const def = PRODUCTS.find((item) => item.name === product);
    if (!def) throw new Error(`${product}: no product (scripts/data/normalize/fan-made/alep-cards.ts, UNLISTED_SCENARIOS)`);
    const quests: HobCard[] = [];
    for (const [id, sides] of raw.dragnSides) {
      const a = sides.a;
      if (!a || straight(a.packName) !== `ALeP - ${product}` || a.type !== "Quest" || !sides.b) continue;
      const stage = Number(a.cost);
      if (!Number.isInteger(stage) || stage < 1) throw new Error(`${product} ${a.name}: no stage number (cost ${a.cost}) on the quest card (scripts/data/normalize/fan-made/alep-cards.ts, unlistedScenarios)`);
      const front = sideOf(a);
      const back = sideOf(sides.b);
      quests.push({
        IsUnique: false,
        CardSubType: null,
        Sphere: null,
        CardSet: product,
        Number: Number(a.numberInPack),
        Quantity: 1,
        HasErrata: false,
        OctgnGuid: id,
        RingsDbCardId: null,
        Title: a.name ?? id,
        Slug: `${titleKey(a.name ?? id).replaceAll(" ", "-")}-${def.packs[0] ?? ""}`,
        CardType: "Quest",
        Front: { ...front, Stats: { ...front.Stats, StageNumber: `${stage}A` } },
        Back: { ...back, Stats: { ...back.Stats, StageNumber: `${stage}B` } },
        EncounterInfo: { EncounterSet: a.encounterSet ?? null, EasyModeQuantity: null, IncludedEncounterSets: [], StageNumber: stage, StageLetter: "A" },
      });
    }
    quests.sort((x, y) => (x.EncounterInfo?.StageNumber ?? 0) - (y.EncounterInfo?.StageNumber ?? 0));
    return { Title: title, Slug: title.replaceAll(" ", "-"), Product: product, Number: number, QuestCards: quests, ScenarioCards: [] };
  });
}

// The slug Hall of Beorn gives a card in its scenario files (`Crossroads-CoE`), by title, where a scenario of the product lists it.
function slugsOf(raw: Pick<RawData, "scenarios">, product: ProductDef): Map<string, { slug: string; set: string | null }> {
  const slugs = new Map<string, { slug: string; set: string | null }>();
  for (const scenario of raw.scenarios) {
    if (scenario.Product !== product.name) continue;
    for (const item of scenario.ScenarioCards) slugs.set(titleKey(item.Title), { slug: item.Slug, set: item.EncounterSet });
  }
  return slugs;
}

/** The uuids RingsDB lists in a product's packs with the collector number it gives each: the player cards of a product whose scenario is not built (ProductDef.playerCardsOnly). RingsDB's number is the one the code is made of, where DragnCards numbers a hero "0.A". */
function listedUuids(raw: Raw, product: ProductDef): Map<string, number> {
  return new Map(product.packs.flatMap((pack) => (raw.ringsdb?.get(pack) ?? []).flatMap((card): [string, number][] => (card.octgnid ? [[card.octgnid.toLowerCase(), card.position]] : []))));
}

/** The Hall of Beorn card of each non-rules card of every fan-made product whose table is in the DragnCards `alep` branch; of a player-cards-only product, each card RingsDB lists. */
export function alepCards(raw: Raw): HobCard[] {
  const cards: HobCard[] = [];
  for (const product of PRODUCTS.filter((item) => item.publisher !== undefined && item.load === "dragncards")) {
    const slugs = slugsOf(raw, product);
    // The cards RingsDB lists in the product's packs (official reprints are already out of it, load-raw.ts withoutOfficialReprints): a player-cards-only product builds only these; any other product
    // builds them too, and skips a DragnCards row with no encounter set that RingsDB does not list, which is the pack's printing of an official card (the "0.n" promo heroes: Frodo Baggins, Dáin Ironfoot, Brand son of Bain).
    const inRingsDb = listedUuids(raw, product);
    const playerUuids = product.playerCardsOnly ? inRingsDb : null;
    const quests = [...raw.scenarios, ...unlistedScenarios(raw)].filter((scenario) => scenario.Product === product.name).flatMap((scenario) => scenario.QuestCards);
    for (const [id, sides] of raw.dragnSides) {
      const front = sides.a;
      if (!front || straight(front.packName) !== `ALeP - ${product.name}` || front.type === "Rules") continue;
      const listedNumber = inRingsDb.get(id.toLowerCase());
      if (playerUuids !== null && listedNumber === undefined) continue;
      if (listedNumber === undefined && !front.encounterSet && raw.ringsdb !== undefined && PLAYER_ROW_TYPES.has(front.type ?? "")) continue;
      // DragnCards files a player side quest (Fulfil Your Oath) as a "Side Quest" too: one with no encounter set that RingsDB lists is the player kind.
      const type = front.type === "Side Quest" && front.encounterSet === CAVE_SET ? "Cave" : front.type === "Side Quest" && front.encounterSet === REGION_SET ? "Region" : front.type === "Side Quest" && !front.encounterSet && listedNumber !== undefined ? "Player_Side_Quest" : HOB_TYPE[front.type ?? ""];
      if (!type) throw new Error(`${product.name} ${front.name}: the DragnCards type ${front.type} has no Hall of Beorn type (scripts/data/normalize/fan-made/alep-cards.ts)`);
      const number = listedNumber ?? Number(front.numberInPack);
      if (!Number.isInteger(number) || number < 1) throw new Error(`${product.name} ${front.name}: no collector number (${front.numberInPack})`);
      const base = {
        IsUnique: front.unique === "1",
        CardSubType: null,
        Sphere: front.sphere ? front.sphere : null,
        CardSet: product.name,
        Number: number,
        Quantity: Number(front.deckbuilderQuantity) || 1,
        HasErrata: false,
        OctgnGuid: id,
        RingsDbCardId: null,
      };
      if (type === "Quest") {
        // The quest card of the scenario file whose number is the table's (86 to 93): both sides come from it, the uuid from the table.
        const quest = quests.find((item) => item.Number === number);
        if (!quest) throw new Error(`${product.name} ${front.name} (#${number}): no scenario file of Hall of Beorn lists the quest card`);
        cards.push({ ...quest, OctgnGuid: id, Front: { ...quest.Front, ImagePath: null }, Back: quest.Back ? { ...quest.Back, ImagePath: null } : null });
        continue;
      }
      const listed = slugs.get(titleKey(front.name ?? ""));
      const set = front.encounterSet ? front.encounterSet : (listed?.set ?? null);
      cards.push({
        ...base,
        Title: front.name ?? id,
        Slug: listed?.slug ?? `${titleKey(front.name ?? id).replaceAll(" ", "-")}-${product.packs[0] ?? ""}`,
        CardType: type,
        Front: sideOf(front),
        Back: sides.b ? sideOf(sides.b) : null,
        EncounterInfo: set === null ? null : { EncounterSet: set, EasyModeQuantity: null, IncludedEncounterSets: [], StageNumber: null, StageLetter: null },
      });
    }
  }
  return cards;
}
