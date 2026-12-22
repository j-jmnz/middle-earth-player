import type { Card } from "../../../src/catalog/card-facts.ts";
import type { PrintedKeywords } from "../../../src/catalog/boundary.ts";
import { PRODUCTS, REPRINTS, REPRINT_PACKS } from "../product-defs.ts";
import { isKeywordLine, parseKeywordTokens } from "./keywords.ts";
import { timingLabels } from "./timings.ts";
import type { Ledger, LedgerEntry } from "../printed/ledger.ts";
import { keyOf } from "../printed/ledger.ts";

const SHADOW = /^Shadow:/;

export function splitFront(entry: LedgerEntry): { text: string | null; shadow: string | null } {
  const body = entry.lines.filter((line) => !SHADOW.test(line));
  const shadow = entry.lines.filter((line) => SHADOW.test(line));
  return { text: body.length > 0 ? body.join("\n") : null, shadow: shadow.length > 0 ? shadow.join("\n") : null };
}

// Loose comparison: the ledger writes icons as words and RingsDB writes them as [icon] tokens and HTML.
function loose(text: string | null | undefined): string[] {
  return (text ?? "")
    .replace(/<[^>]+>/g, "")
    .replace(/\[(\w+)\]/g, "$1")
    .replaceAll("`", "'")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .split(/\r?\n/)
    .map((line) => line.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim())
    .filter((line) => line !== "");
}

export type Difference = { key: string; ledger: string[]; source: string[] };

// The printings (a pack code, or the product's name where the reader wrote that) of the Dream-chaser box cards. Hall of Beorn lists some of their keywords as text only (Immune to player card
// effects on the ships and the Thing in the Depths), so for these cards the keyword sentences that open a line of the scan-read ledger are
// keywords the card has, and the Sailing success symbols the ledger counts are kept with them (dcce.sailing-tests).
export const LEDGER_KEYWORD_PACKS: ReadonlySet<string> = new Set(PRODUCTS.filter((product) => product.ledgerKeywords).flatMap((product) => [product.name, ...product.packs]));

const KEEPS_RINGSDB: ReadonlySet<string> = new Set(REPRINTS.filter((reprint) => reprint.keepsRingsDb).map((reprint) => reprint.pack));

// The keywords the sentences that open each line of a card's text name ("Immune to player card effects. Cannot be optionally engaged." opens with one); a line stops at its first sentence that is not a keyword.
function openingKeywords(lines: readonly string[]): PrintedKeywords {
  const sentences: string[] = [];
  for (const line of lines) {
    for (const sentence of line.split(/(?<=\.)\s+/)) {
      const parsed = parseKeywordTokens([sentence]);
      if (parsed.unknown.length > 0 || Object.keys(parsed.keywords).length === 0) break;
      sentences.push(sentence);
    }
  }
  return parseKeywordTokens(sentences).keywords;
}

function ledgerKeywords(entry: LedgerEntry): PrintedKeywords {
  const keywords = openingKeywords(entry.lines);
  return entry.sailingSuccess ? { ...keywords, sailingSuccess: entry.sailingSuccess } : keywords;
}

// Hall of Beorn and DragnCards list "Immune to player card effects" as text only on many cards (Spider Burrow, Poros Garrison, Priest of Sauron): a card whose text opens a line with it has the keyword, in any pack.
export function immuneFromText(cards: readonly Card[]): Card[] {
  return cards.map((card) => (card.keywords?.immune || !openingKeywords((card.text ?? "").split("\n")).immune ? card : { ...card, keywords: { ...card.keywords, immune: true } }));
}

// A double-sided location whose side B opens with the Uncharted keyword (dcce.uncharted): the card has it, and the engine reads it only while the card lies on that side.
function uncharted(entry: LedgerEntry): PrintedKeywords {
  return ledgerKeywords(entry).uncharted ? { uncharted: true } : {};
}

// The title-side facts an override gives a side B whose source has none (type, traits, unique mark).
function pickBackFacts(back: Card["back"]): Pick<NonNullable<Card["back"]>, "typeName" | "traits" | "isUnique" | "statsX" | "keywords"> {
  return { ...(back?.keywords != null ? { keywords: back.keywords } : {}), ...(back?.typeName != null ? { typeName: back.typeName } : {}), ...(back?.traits != null ? { traits: back.traits } : {}), ...(back?.isUnique != null ? { isUnique: back.isUnique } : {}), ...(back?.statsX != null ? { statsX: back.statsX } : {}) };
}

// Cards whose text came from Hall of Beorn take the ledger text. The core-set cards of the starter lists keep
// RingsDB's marked-up text (the card screen renders it); their ledger entries are still compared.
function pickBackStats(back: Card["back"]): Partial<Record<"willpower" | "threat" | "engagementCost" | "attack" | "defense" | "health" | "victory", number>> {
  const stats: Partial<Record<"willpower" | "threat" | "engagementCost" | "attack" | "defense" | "health" | "victory", number>> = {};
  for (const stat of ["willpower", "threat", "engagementCost", "attack", "defense", "health", "victory"] as const) if (back?.[stat] != null) stats[stat] = back[stat];
  return stats;
}

// The Glittering Caves' printed marks read from the pictures (caveEdges, clueCave): the path borders of a cave card, and the code of the cave a clue card names.
function caveMarks(a: LedgerEntry | undefined, caveCodes: ReadonlyMap<string, string>): PrintedKeywords {
  const clue = a?.clueCave === undefined ? undefined : caveCodes.get(a.clueCave);
  if (a?.clueCave !== undefined && clue === undefined) throw new Error(`${a.code}: the clue names the cave ${a.clueCave}, which no cave card has`);
  return { ...(a?.caveEdges ? { caveEdges: a.caveEdges } : {}), ...(clue ? { clueCave: clue } : {}) };
}

export function applyPrinted(cards: readonly Card[], ledger: Ledger): { cards: Card[]; differences: Difference[] } {
  const differences: Difference[] = [];
  const caveCodes = new Map(cards.filter((card) => card.type === "cave").map((card) => [card.name, card.code]));
  const out = cards.map((card) => {
    const a = ledger.byKey.get(keyOf(card.code, "A"));
    const b = ledger.byKey.get(keyOf(card.code, "B"));
    if (!a && !b) return card;
    const front = a ? splitFront(a) : { text: card.text, shadow: card.shadowText };
    const sourceFront = [card.text, card.shadowText].filter((part): part is string => !!part).join("\n");
    const sourceBack = card.back?.text ?? null;
    const compare = (key: string, ledgerLines: readonly string[], source: string | null) => {
      const left = ledgerLines.flatMap((line) => loose(line));
      const right = loose(source);
      if (left.join(" ") === right.join(" ")) return;
      differences.push({ key, ledger: left.filter((line) => !right.includes(line)), source: right.filter((line) => !left.includes(line)) });
    };
    if (a) compare(keyOf(card.code, "A"), a.lines, sourceFront);
    if (b) compare(keyOf(card.code, "B"), b.lines, sourceBack);
    // A card whose text came from Hall of Beorn takes the ledger text: the box cards (a saga box's reprint (MEC109, MEC112), and
    // every campaign, quest, encounter, boon and burden card). A deck-legal player card keeps its RingsDB text.
    // A reprint that keepsRingsDb (ReprintDef) leaves its deck-legal player cards as RingsDB has them.
    if (card.deckLegal && !card.printings.some((printing) => REPRINT_PACKS.has(printing.pack) && !KEEPS_RINGSDB.has(printing.pack))) return card;
    const backText = b ? (b.lines.length > 0 ? b.lines.join("\n") : null) : (card.back?.text ?? null);
    // The stats an override read from the scan of the Upgraded side stay on it (dcce.scalable-upgradable), and the Victory of the Stormcaller's Campaign Mode only side (dcce.campaign-mode).
    const back = b || card.back ? { name: card.back?.name ?? null, text: backText, questPoints: card.back?.questPoints ?? null, stage: card.back?.stage ?? null, ...pickBackStats(card.back), ...pickBackFacts(card.back) } : null;
    // A quest stage is played on its side B, so its keywords (Sailing) are read from that side too.
    const sea = a && LEDGER_KEYWORD_PACKS.has(a.printing) ? { keywords: { ...(card.keywords ?? {}), ...ledgerKeywords(a), ...(card.type === "quest" && b ? ledgerKeywords(b) : {}), ...(card.type === "location" && b ? uncharted(b) : {}) } } : {};
    // The Sauron's Eye icons an encounter card prints (mec113.fortitude-tests) come from the ledger in any pack.
    const eyes = a?.eyeIcons ? { keywords: { ...(sea.keywords ?? card.keywords ?? {}), eyeIcons: a.eyeIcons } } : {};
    // The racing result an encounter card prints (vom.racing-x-tests) comes from the ledger in any pack.
    const racing = a?.racingMark && a.racingMark !== "none" ? { keywords: { ...(eyes.keywords ?? sea.keywords ?? card.keywords ?? {}), racingMark: a.racingMark } } : {};
    // PASS (dwd.locate-test) is a line of its own on the scan that Hall of Beorn leaves out: the card has the keyword in any pack.
    const passes = a?.lines.some((line) => line.trim() === "PASS.") ? { keywords: { ...(racing.keywords ?? eyes.keywords ?? sea.keywords ?? card.keywords ?? {}), pass: true } } : {};
    const marks = caveMarks(a, caveCodes);
    const caves = Object.keys(marks).length > 0 ? { keywords: { ...(passes.keywords ?? racing.keywords ?? eyes.keywords ?? sea.keywords ?? card.keywords ?? {}), ...marks } } : {};
    return {
      ...card,
      ...sea,
      ...eyes,
      ...racing,
      ...passes,
      ...caves,
      text: front.text,
      shadowText: front.shadow,
      back,
      timings: [...timingLabels(front.text, isKeywordLine, card.type === "campaign"), ...timingLabels(backText, isKeywordLine, card.type === "campaign"), ...(front.shadow ? ["shadow"] : [])],
    };
  });
  return { cards: out, differences };
}
