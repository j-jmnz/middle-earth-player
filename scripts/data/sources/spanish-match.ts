import type { Card } from "../../../src/catalog/card-facts.ts";

// Which card of ours a picture of the site is (docs/architecture.md, Language pictures on every platform). The site numbers most cards as we do, but not all of them, and a few of its codes are another card of ours: its
// 10160 is Dark Halls (our 101160), ours is Mysterious Omens. So each picture is held against the site's own record of the code (its hover text): the type, the sphere, the cost and every number both print must agree.

/** The facts of a card that the site's record is held against. */
export type MatchCard = Pick<Card, "code" | "type" | "engagementCost" | "threat" | "attack" | "defense" | "health" | "willpower" | "questPoints" | "stage" | "cost" | "sphere">;

// Our code prefix and the site's for the packs it numbers in its own way: the print-on-demand scenarios (150101 is our 00001) and the cards of The Dread Realm whose own number an Angmar Awakened campaign card has.
const RENUMBERED: readonly { ours: RegExp; site: string }[] = [
  { ours: /^000(\d\d)$/, site: "1501" }, // The Massing at Osgiliath
  { ours: /^502(\d\d)$/, site: "1502" }, // The Battle of Lake-town
  { ours: /^503(\d\d)$/, site: "1503" }, // The Stone of Erech
  { ours: /^1470(\d\d)$/, site: "1504" }, // The Old Forest
  { ours: /^1480(\d\d)$/, site: "1505" }, // Fog on the Barrow-downs
  { ours: /^506(\d\d)$/, site: "1506" }, // The Ruins of Belegost
  { ours: /^507(\d\d)$/, site: "1507" }, // Murder at the Prancing Pony
  { ours: /^508(\d\d)$/, site: "1508" }, // The Siege of Annúminas
  { ours: /^1011(5[6-9]|6[0-4])$/, site: "101" }, // The Dread Realm
];

// The site's code prefix of each Nightmare deck it holds, in the order of ours: 900101 is deck 01 card 01, the site's 201101. It has the decks up to Into Fangorn (9030) and no deck's setup card.
const NIGHTMARE_DECKS = ["2011", "2012", "2013", "2021", "2022", "2023", "2024", "2025", "2026", "2031", "2032", "2033", "2041", "2042", "2043", "2044", "2045", "2046", "2051", "2052", "2053", "2061", "2062", "2063", "2064", "2065", "2066", "2071", "2072", "2073"];

// Single cards that stand in each other's place on the site, matched by their text: three of The Sands of Harad (Mirage, Seek Shade, Were-worm) and four "Search for an Exit" stages of Khazad-dûm. One "Exploring Gundabad" stage has the next number.
// The player cards of The Wilds of Rhovanion and The Mountain of Fire are under their printed numbers there, which our codes leave for seven of them (Beorning Skin-changer is 19004 here, number 6 on the card).
const SWAPPED: Readonly<Record<string, string>> = {
  "16022": "16028", "16023": "16022", "16028": "16023", "03070": "03074", "03071": "03070", "03073": "03071", "03074": "03073", "19135": "19136",
  "19004": "19006", "19005": "19007", "19006": "19004", "19007": "19005", "146009": "146013", "146010": "146009", "146013": "146010",
};

// Cards whose record has one number typed wrong beside the right name (Marauding Orc's engagement cost is 35 there, 25 on the card), so their numbers are not compared. The health of Soldier of
// Gondor (22002) and Tom Bombadil (22010) is wrong there, and so is the willpower of Gildor Inglorion (141077) and Army of the Dead (145068). The last three are Nightmare cards whose Spanish print itself has one number other than our data (Ravenous Hawk has 3 hit points there, 4 here).
const WRONG_NUMBER: ReadonlySet<string> = new Set(["02082", "03055", "06072", "09045", "10040", "10139", "12151", "141077", "145068", "146047", "22002", "22010", "900402", "900505", "901602"]);

/** The code the site has a card of ours under. */
export function siteCodeOf(code: string): string {
  const swapped = SWAPPED[code];
  if (swapped !== undefined) return swapped;
  for (const { ours, site } of RENUMBERED) {
    const digits = ours.exec(code)?.[1];
    if (digits !== undefined) return `${site}${digits}`;
  }
  const nightmare = /^90(\d\d)(\d\d)$/.exec(code);
  const deck = nightmare && NIGHTMARE_DECKS[Number(nightmare[1]) - 1];
  return deck ? `${deck}${nightmare[2]}` : code;
}

/** What the site's record of a code says: the card's Spanish name on each side, its type word, the numbers it prints and, on a player card, its cost and sphere (as the site writes them). */
export type SiteRecord = { name: string; nameB: string; type: string; numbers: Partial<Record<"engagementCost" | "threat" | "attack" | "defense" | "health" | "willpower" | "questPoints", number>>; stage: string | null; cost?: string; sphere?: string };

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
/** The site's HTML entities as characters. */
export const decodeEntities = (html: string): string => html.replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (all, dec?: string, hex?: string, name?: string) => (dec ? String.fromCodePoint(Number(dec)) : hex ? String.fromCodePoint(parseInt(hex, 16)) : (ENTITIES[(name ?? "").toLowerCase()] ?? all)));

// The records of The Land of Sorrow hold their accents in an old code page ("L¡mite", "Despu‚s", "Traici¢n"), told by a letter no Spanish text has. An á came through as a plain space, which is mended
// only in the words these records hold, before a reader collapses the spaces; a lost quotation mark came through as "?".
const OLD_ACCENTS: Readonly<Record<string, string>> = { "\u00a0": "á", "\u0082": "é", "\u201a": "é", "¡": "í", "¢": "ó", "£": "ú", "¤": "ñ" };
const CODE_PAGE = /[\u0082\u201a¢£¤]/;
const LOST_A: readonly [RegExp, string][] = [[/ {2}(?=rea\b)/g, " á"], [/\bdem s\b/g, "demás"], [/\bm s\b/g, "más"], [/\best {2}/g, "está "]];
export const mended = (html: string): string => {
  if (!CODE_PAGE.test(html)) return html;
  const letters = html.replace(/[\u00a0\u0082\u201a¡¢£¤]/g, (letter) => OLD_ACCENTS[letter] ?? letter).replace(/(?<=: )\?(?=<b>)|(?<=\.)\?(?=\.)/g, '"');
  return LOST_A.reduce((text, [lost, word]) => text.replace(lost, word), letters);
};

const text = (html: string): string => decodeEntities(html.replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();
const NUMBER = /^\d+$/;
const STAT_TITLES = { willpower: "Voluntad", threat: "Amenaza", attack: "Ataque", defense: "Defensa", health: "Puntos de impacto" } as const;

/** Reads the hover text of a code (`textout` of the site's answer), or null when it has no card. */
export function recordOf(hover: string): SiteRecord | null {
  const html = mended(hover);
  const name = /class="tcard-name">(.*?)<\/h4>/s.exec(html)?.[1];
  const info = /class="card-info">(.*?)<\/div>/s.exec(html)?.[1];
  if (name === undefined || info === undefined) return null;
  // A player card's line is its type, then its cost, or a hero's Threat: "Aliado. Coste: 2", "Héroe. Amenaza: 12".
  const [, type = info, word, value = ""] = /^(.*?)\. *(?:<\/span>)? *(Coste|Amenaza): *(.*)$/s.exec(info) ?? [];
  const cost = word === "Coste" ? text(value) : undefined;
  const sphere = text(/class="card-sphere">(.*?)<\/span>/s.exec(html)?.[1] ?? "");
  // The victory points stand in the same line, in a span of their own.
  const stats = (/class="card-stats">(.*?)<\/div>/s.exec(html)?.[1] ?? "").replace(/<span class="pull-right">.*?<\/span>/s, "");
  const numbers: SiteRecord["numbers"] = {};
  if (word === "Amenaza" && NUMBER.test(text(value))) numbers.threat = Number(text(value));
  for (const [stat, title] of Object.entries(STAT_TITLES)) {
    const value = new RegExp(`(\\d+) <span class='[^']*' title='${title}'`).exec(stats)?.[1];
    if (value !== undefined) numbers[stat as keyof typeof STAT_TITLES] = Number(value);
  }
  // A number in brackets is the engagement cost of an enemy, which stands first, and the quest points of any other card, which stand last (after a "(0)" on a few).
  const brackets = [...stats.matchAll(/\((\d+)\)/g)].map((match) => Number(match[1]));
  const enemy = /^enem/i.test(type);
  const bracket = enemy ? brackets[0] : brackets.at(-1);
  if (bracket !== undefined) numbers[enemy ? "engagementCost" : "questPoints"] = bracket;
  const stage = /\((\d+) ([A-Z])-[A-Z]\)/.exec(stats);
  // A double-sided card's name is "<side A> / <side B>", or one name when both sides have it.
  // With one name, side B's is side A's, right or not: `pnpm data build -- --verbose` lists those cards (spanish/report.ts).
  const [nameA = "", nameB = nameA] = text(name).split(" / ").map((side) => side.trim());
  return { name: nameA, nameB, type: text(type), numbers, stage: stage ? `${stage[1]}${stage[2]}` : null, ...(cost !== undefined ? { cost } : {}), ...(sphere !== "" ? { sphere } : {}) };
}

// The site's type words for each of our types. It prints a few in English ("Quest"), though the card is Spanish.
const TYPE_WORDS: Readonly<Record<string, RegExp>> = {
  enemy: /^enem/i,
  "ship-enemy": /^enem/i,
  location: /^(lugar|location)/i,
  treachery: /^(traición|treachery)/i,
  quest: /^(misión$|quest)/i,
  "encounter-side-quest": /secundaria|side quest/i,
  objective: /^(objetivo|objective)/i,
  "ship-objective": /^(objetivo|objective)/i,
  hero: /^(héroe|hero)/i,
  ally: /^(aliado|ally)/i,
  attachment: /^(vinculada|attachment)/i,
  event: /^(evento|event)/i,
  // Stinker (21071), the one treasure the encounter folder has, is a treachery there.
  treasure: /^(tesoro|treasure|traición|treachery)/i,
  "player-side-quest": /^misión de jugador/i,
  contract: /^contrato/i,
};

// The site's word for each sphere. A sphere absent here is not compared.
const SPHERE_WORDS: Readonly<Record<string, string>> = { leadership: "Liderazgo", tactics: "Táctica", spirit: "Espíritu", lore: "Saber", neutral: "Neutral", baggins: "Bolsón", fellowship: "Comunidad" };

/** Why the site's record is not this card, or null when it is. The site has no record of a campaign card, so a campaign card matches only a code with none. */
export function mismatch(card: MatchCard, record: SiteRecord | null): string | null {
  if (card.type === "campaign") return record ? `the site's card is "${record.name}" (${record.type}), ours is a campaign card` : null;
  if (!record) return "the site has no record of the card";
  if (!TYPE_WORDS[card.type]?.test(record.type)) return `the site's card is "${record.name}" (${record.type}), ours is of type ${card.type}`;
  const sphere = card.sphere === null ? undefined : SPHERE_WORDS[card.sphere];
  if (sphere !== undefined && record.sphere !== undefined && record.sphere !== sphere) return `"${record.name}" is of ${record.sphere} on the site, ${card.sphere} here`;
  // A cost that is no number (X, a dash) is not compared: the site leaves it empty or writes 0 on a few.
  if (record.cost !== undefined && card.cost !== null && NUMBER.test(record.cost) && NUMBER.test(card.cost) && record.cost !== card.cost) return `"${record.name}" costs ${record.cost} on the site, ${card.cost} here`;
  if (WRONG_NUMBER.has(card.code)) return null;
  for (const [stat, value] of Object.entries(record.numbers) as [keyof SiteRecord["numbers"], number][]) {
    const ours = card[stat];
    if (typeof ours === "number" && ours !== value) return `"${record.name}" has ${stat} ${value} on the site, ${ours} here`;
  }
  if (card.type === "quest" && card.stage && record.stage && card.stage !== record.stage) return `"${record.name}" is stage ${record.stage} on the site, ${card.stage} here`;
  return null;
}
