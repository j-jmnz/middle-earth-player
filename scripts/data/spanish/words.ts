import type { Card } from "../../../src/catalog/card-facts.ts";
import type { SpanishTextRow } from "../sources/spanish-text-parse.ts";
import { brokenAccents, iconNames, TEXT_FIELDS, textProblems, type Check, type TextFields } from "./checks.ts";
import type { SpanishOverrides } from "./overrides.ts";

// data/cards-es.json from data/raw/spanish/text.json (docs/architecture.md, Spanish card text): every official card with the Spanish name and text that passed the checks, and why the rest is held back.
// A name and a text are held apart, each as a whole: a text is never half Spanish. Pure; the build calls it.

export type SpanishCard = {
  code: string;
  name?: string;
  nameB?: string;
  traits?: string;
  text?: string;
  shadow?: string;
  textB?: string;
  /** The card of the same English name and text whose record the words are, for a card the site holds none of. */
  from?: string;
  /** Why the English text has no Spanish one here; absent when it has one, or when the card prints no text. */
  held?: string[];
  /** Why the card has no Spanish name; absent when it has one. */
  noName?: string;
};

type Words = { name: string; nameB: string } & TextFields & { errata: boolean; sides: boolean };

const LOST_ISLAND = "Isla Perdida";
const ENGLISH_SIDE_B = /^(?:<b>)?Side B\b/m;
// The facedown side of an uncharted location is Lost Island on every copy, and the site's record has side A alone.
const uncharted = (card: Pick<Card, "back">): boolean => card.back?.text?.startsWith("Uncharted.") === true;
const SIDE_LINE = /^(?:<b>)?\s*Lado ([AB])\s*\.?\s*(?:<\/b>)?\s*\.?$/;
const SHADOW_LINE = /^(?:<[bi]>)*Sombra\b/;
const COPIES = /\s*\(\s*x\s*\d+[^)]*\)\s*$/i;

/** The English text of a card, field by field. */
export const englishOf = (card: Pick<Card, "text" | "shadowText" | "back">): TextFields => ({ text: card.text ?? "", shadow: card.shadowText ?? "", textB: uncharted(card) ? "" : (card.back?.text ?? "") });

const hasText = (fields: TextFields): boolean => fields.text !== "" || fields.shadow !== "" || fields.textB !== "";

/** A one-block record with its sides marked inside it ("Lado A.", "Lado B.", a contract) as its two sides, or null. */
function splitSides(block: string): [string, string] | null {
  const lines = block.split("\n");
  const at = lines.findIndex((line) => SIDE_LINE.exec(line)?.[1] === "B");
  if (at < 0) return null;
  const front = lines.slice(0, at).filter((line) => SIDE_LINE.exec(line)?.[1] !== "A");
  return [front.join("\n"), lines.slice(at + 1).join("\n")];
}

/** Which block of a record is which field of the card. `sides` is true when the blocks cannot be told apart. */
export function fieldsOf(card: Pick<Card, "type" | "back" | "text" | "shadowText">, row: Pick<SpanishTextRow, "blocks" | "folder">): TextFields & { sides: boolean } {
  const [first = "", second = "", ...rest] = row.blocks;
  const more = rest.some((block) => block !== "");
  if (card.type === "quest") return { text: first, shadow: "", textB: second, sides: more };
  // A contract's English text holds both sides ("Side B"), so its Spanish one does too; side B is also its own text.
  if (ENGLISH_SIDE_B.test(card.text ?? "")) {
    const text = row.blocks.filter((block) => block !== "").join("\n");
    return { text, shadow: "", textB: card.back?.text ? (splitSides(text)?.[1] ?? "") : "", sides: false };
  }
  if (card.back?.text && !uncharted(card)) {
    const split = second === "" ? splitSides(first) : null;
    if (split) return { text: split[0], shadow: "", textB: split[1], sides: more };
    return { text: first, shadow: "", textB: second, sides: more || (card.shadowText ?? "") !== "" };
  }
  // A treasure that is an encounter card (Stinker) stands in the player folder and still has its shadow block.
  const shadowed = (card.shadowText ?? "") !== "";
  if (row.folder === "player" && !shadowed) return { text: row.blocks.filter((block) => block !== "").join("\n"), shadow: "", textB: "", sides: false };
  // A few records write the shadow effect under the text, in the one block: its own line starts with the label.
  const at = shadowed && second === "" ? first.split("\n").findLastIndex((line) => SHADOW_LINE.test(line)) : -1;
  if (at < 0) return { text: first, shadow: second, textB: "", sides: more };
  const lines = first.split("\n");
  return { text: lines.slice(0, at).join("\n"), shadow: lines.slice(at).join("\n"), textB: "", sides: more };
}

function wordsOf(card: Card, row: SpanishTextRow): Words {
  const { sides, ...fields } = fieldsOf(card, row);
  const nameB = card.back ? (uncharted(card) ? LOST_ISLAND : row.nameB) : "";
  return { name: row.name.replace(COPIES, ""), nameB: nameB.replace(COPIES, ""), ...fields, errata: row.errata, sides };
}

function corrected(code: string, words: Words, overrides: SpanishOverrides): Words {
  const next = { ...words };
  for (const fix of overrides.corrections.filter((entry) => entry.code === code)) {
    if (fix.field !== "traits") next[fix.field] = replaced(code, fix.field, next[fix.field], fix.from, fix.to);
  }
  return next;
}

function replaced(code: string, field: string, value: string, from: string, to: string): string {
  const parts = value.split(from);
  if (parts.length !== 2) throw new Error(`data/overrides-es.json: ${code} ${field} holds ${JSON.stringify(from)} ${parts.length - 1} times, not once`);
  return parts.join(to);
}

/** A text with the misspelt words of the table put right, and the words it used in `used`. */
export function spelled(text: string, spelling: Readonly<Record<string, string>>, used?: Set<string>): string {
  return text.replace(/\p{L}+/gu, (word) => {
    const key = word.toLowerCase();
    const right = Object.hasOwn(spelling, key) ? spelling[key] : undefined;
    if (right === undefined) return word;
    used?.add(key);
    return word.charAt(0) === key.charAt(0) ? right : right.charAt(0).toUpperCase() + right.slice(1);
  });
}

/** Cards that print the same in English: one can take the other's Spanish words. */
const twinKey = (card: Card): string => JSON.stringify([card.name, card.type, card.text, card.shadowText, card.back?.name ?? null, card.back?.text ?? null]);

export type SpanishInput = { cards: readonly Card[]; rows: readonly SpanishTextRow[]; overrides: SpanishOverrides; errata: ReadonlySet<string> };

export function buildSpanishWords({ cards, rows, overrides, errata }: SpanishInput): SpanishCard[] {
  const official = cards.filter((card) => card.origin === undefined).sort((a, b) => a.code.localeCompare(b.code));
  const byCode = new Map(official.map((card) => [card.code, card]));
  const rowByCode = new Map(rows.map((row) => [row.code, row]));
  for (const { code } of [...overrides.corrections, ...overrides.allow, ...overrides.hold]) {
    if (!byCode.has(code)) throw new Error(`data/overrides-es.json: ${code} is no official card`);
  }
  for (const { code } of overrides.corrections) if (!rowByCode.has(code)) throw new Error(`data/overrides-es.json: ${code} has a correction and no record`);

  const recorded = new Map<string, Words>();
  const used = new Set<string>();
  for (const card of official) {
    const row = rowByCode.get(card.code);
    if (!row) continue;
    const words = corrected(card.code, wordsOf(card, row), overrides);
    for (const field of TEXT_FIELDS) words[field] = spelled(words[field], overrides.spelling, used);
    recorded.set(card.code, words);
  }
  const idle = Object.keys(overrides.spelling).filter((word) => !used.has(word));
  if (idle.length > 0) throw new Error(`data/overrides-es.json: no record holds the misspelling ${idle.join(", ")}`);
  const names = iconNames(cards.map((card) => card.name));
  const donors = new Map<string, string>();
  for (const card of official) if (recorded.has(card.code) && !donors.has(twinKey(card))) donors.set(twinKey(card), card.code);

  return official.map((card) => {
    const donor = recorded.has(card.code) ? undefined : donors.get(twinKey(card));
    const words = recorded.get(donor ?? card.code);
    const english = englishOf(card);
    const entry: SpanishCard = { code: card.code, ...(donor !== undefined ? { from: donor } : {}) };
    // A card reads what is allowed or held for it, and a borrower what stands for its donor too.
    const own = <T extends { code: string }>(list: readonly T[]): T[] => list.filter((item) => item.code === card.code || item.code === donor);
    if (!words) {
      entry.noName = "no record";
      if (hasText(english)) entry.held = ["no record"];
      return entry;
    }
    const nameHold = own(overrides.hold).find((item) => item.part === "name");
    if (nameHold && (words.name === "" || brokenAccents(words.name) || brokenAccents(words.nameB))) throw new Error(`data/overrides-es.json: ${card.code} holds a name that is held without it`);
    if (words.name === "" || brokenAccents(words.name) || brokenAccents(words.nameB)) entry.noName = words.name === "" ? "empty" : "accents";
    else if (nameHold) entry.noName = `read: ${nameHold.reason}`;
    else {
      entry.name = words.name;
      if (words.nameB !== "") entry.nameB = words.nameB;
    }
    const traits = card.traits.map((trait) => overrides.traits[trait]);
    if (traits.length > 0 && traits.every((trait) => trait !== undefined)) entry.traits = traits.map((trait) => `${trait}.`).join(" ");
    for (const fix of overrides.corrections.filter((item) => item.code === card.code && item.field === "traits")) entry.traits = replaced(card.code, fix.field, entry.traits ?? "", fix.from, fix.to);
    if (!hasText(english) && !hasText(words)) return entry;

    const failed: string[] = textProblems(english, words, names, overrides.traits);
    if (card.hasErrata || card.errata !== null || errata.has(card.code) || words.errata) failed.push("errata" satisfies Check);
    const allowed = own(overrides.allow).flatMap((item) => item.checks as readonly string[]);
    for (const item of overrides.allow.filter((row) => row.code === card.code)) {
      const idle = item.checks.filter((check) => !failed.includes(check));
      if (idle.length > 0) throw new Error(`data/overrides-es.json: ${card.code} allows ${idle.join(", ")}, which it does not fail`);
    }
    const held = failed.filter((check) => !allowed.includes(check));
    if (words.sides) held.push("sides");
    for (const item of own(overrides.hold).filter((row) => row.part === "text")) {
      if (held.length > 0 && item.code === card.code) throw new Error(`data/overrides-es.json: ${card.code} holds a text that ${held.join(", ")} holds without it`);
      held.push(`read: ${item.reason}`);
    }
    if (held.length > 0) entry.held = held;
    else {
      if (words.text !== "") entry.text = words.text;
      if (words.shadow !== "") entry.shadow = words.shadow;
      if (words.textB !== "") entry.textB = words.textB;
    }
    return entry;
  });
}

/** data/cards-es.json: one card a line. */
export const renderSpanishWords = (cards: readonly SpanishCard[]): string => `[\n${cards.map((card) => `  ${JSON.stringify(card)}`).join(",\n")}\n]\n`;

/** The codes the FAQ's errata name (data/rules/entries.json). */
export const errataCodes = (entries: readonly { id: string }[]): Set<string> => new Set(entries.flatMap((entry) => /^faq\.errata\.(\d+)/.exec(entry.id)?.[1] ?? []));
