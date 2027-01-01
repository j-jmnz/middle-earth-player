import type { Card } from "../../../src/catalog/card-facts.ts";
import { TEXT_FIELDS, type TextFields } from "./checks.ts";
import { englishOf, type SpanishCard } from "./words.ts";

// What a person reads after a sync (docs/architecture.md, Spanish card text): the shown texts that may have lost or changed a word, which no check can judge. Printed by `pnpm data build -- --verbose`;
// nothing fails on it. A list is candidates, most of them right.

const TERMS: readonly { term: string; english: RegExp; spanish: RegExp }[] = [
  { term: "discard", english: /\bdiscard(?!\s+pile)\w*/gi, spanish: /\bdescart(?!es\b)\p{L}*/giu },
  { term: "shuffle", english: /\bshuffle\w*/gi, spanish: /\bbaraj\p{L}*/giu },
  { term: "cannot", english: /\bcannot\b/gi, spanish: /\bno (?:se )?(?:puede|podrá)n?\b/giu },
  { term: "each player", english: /\beach player\b/gi, spanish: /\bcada jugador\b/giu },
  { term: "Event", english: /\bevents?\b/gi, spanish: /\beventos?\b/giu },
  { term: "Objective", english: /\bobjectives?\b/gi, spanish: /\bobjetivos?\b/giu },
];
const LISTED = 40;
const COMMON = 20;

const whole = (fields: Partial<TextFields>): string => TEXT_FIELDS.map((field) => fields[field] ?? "").join("\n");
const times = (text: string, pattern: RegExp): number => text.match(pattern)?.length ?? 0;
const listed = (codes: readonly string[]): string => `${codes.length}: ${codes.slice(0, LISTED).join(" ")}${codes.length > LISTED ? " ..." : ""}`;

/** Whether two words differ by one letter changed, added or lost. */
export function oneLetter(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let from = 0;
  while (from < a.length && a[from] === b[from]) from += 1;
  const [left, right] = [a.slice(from + (a.length >= b.length ? 1 : 0)), b.slice(from + (b.length >= a.length ? 1 : 0))];
  return left === right;
}

export function spanishReport(cards: readonly Card[], words: readonly SpanishCard[]): string[] {
  const byCode = new Map(cards.map((card) => [card.code, card]));
  const shown = words.flatMap((entry) => {
    const card = byCode.get(entry.code);
    const spanish = whole(entry);
    return card && spanish.trim() !== "" ? [{ code: entry.code, card, english: whole(englishOf(card)), spanish }] : [];
  });
  const lines = TERMS.map(({ term, english, spanish }) => {
    const codes = shown.filter((row) => times(row.english, english) !== times(row.spanish, spanish)).map((row) => row.code);
    return `"${term}" counted otherwise, ${listed(codes)}`;
  });

  const named = words.flatMap((entry) => {
    const english = byCode.get(entry.code)?.name ?? "";
    return entry.name !== undefined && english.includes(" ") ? [{ english, spanish: entry.name.toLowerCase() }] : [];
  });
  const uncited = shown.filter((row) => named.some((name) => name.english !== row.card.name && row.english.includes(name.english) && !named.some((other) => other.english === name.english && row.spanish.toLowerCase().includes(other.spanish))));
  lines.push(`a card named in English and not in Spanish, ${listed(uncited.map((row) => row.code))}`);

  const found = new Map<string, string[]>();
  for (const row of shown) for (const word of row.spanish.toLowerCase().match(/\p{L}{4,}/gu) ?? []) found.set(word, [...(found.get(word) ?? []), row.code]);
  const common = [...found].filter(([, codes]) => codes.length >= COMMON).map(([word]) => word);
  const rare = [...found].flatMap(([word, codes]) => {
    const like = codes.length === 1 ? common.find((other) => oneLetter(word, other)) : undefined;
    return like ? [`${word}>${like} ${codes[0]}`] : [];
  });
  // The site gives one name for a card whose sides it names alike, and side B then takes side A's (spanish-match.ts): read these against their pictures.
  const oneTitle = words.filter((entry) => byCode.get(entry.code)?.back && entry.name !== undefined && entry.nameB === entry.name).map((entry) => entry.code);
  lines.push(`side B under side A's title, all ${oneTitle.length}: ${oneTitle.join(" ")}`);
  lines.push(`rare words one letter from a common one, ${rare.length}: ${rare.sort().join(", ")}`);
  return lines;
}
