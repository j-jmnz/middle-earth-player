// Reads the numbered items of a rulings page (A Long Extended Party's Semi-official Errata & FAQ: 1.xx FFG's rules clarifications, 2.xx its
// Q&A, 3.xxx the designer's answers) from its HTML: each item's number, date, source number and text, and the card references in the text
// ("Lingering Venom [CORE 137]", "Dwarf Pipe [TH 7/DoD 30]"). Pure: the sync (sources/rulings.ts) fetches the page and resolves the cards.
import { sha256 } from "../sources/fetch.ts";

export type RulingItem = { id: string; date: string | null; source: number | null; text: string; sha256: string };

/** One bracketed reference: the set abbreviations with their card numbers, and the words before it (the card's name ends them). */
export type CardRef = { ref: string; parts: readonly { set: string; number: number }[]; before: string };

const NAMED: Readonly<Record<string, string>> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”" };
const HEADING = "\u0000";
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

function decode(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name.startsWith("#")) return String.fromCodePoint(name[1]?.toLowerCase() === "x" ? Number.parseInt(name.slice(2), 16) : Number(name.slice(1)));
    return NAMED[name.toLowerCase()] ?? whole;
  });
}

/** The page as text: a line for each paragraph and list item, with each heading marked so an item ends at it. */
function pageText(html: string): string {
  const body = html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<h[1-6]\b[^>]*>/gi, `\n${HEADING}`)
    .replace(/<li\b[^>]*>/gi, "\n- ")
    .replace(/<br\s*\/?>|<\/(p|li|h[1-6]|ol|ul|div|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, "");
  return decode(body).replace(/ /g, " ");
}

function isoDate(day: string, month: string, year: string): string | null {
  const at = MONTHS.indexOf(month.toLowerCase());
  return at < 0 ? null : `${year}-${String(at + 1).padStart(2, "0")}-${day.padStart(2, "0")}`;
}

/** The numbered items, in page order. An item's text runs from its "(3.372)" mark to the next mark or heading. */
export function parseRulings(html: string): RulingItem[] {
  const text = pageText(html);
  const marks = [...text.matchAll(/(?:^|\n)[ \t]*\((\d\.\d{2,3})\)[ \t]*/g)];
  const items: RulingItem[] = [];
  const seen = new Set<string>();
  for (const [at, mark] of marks.entries()) {
    const id = mark[1] ?? "";
    // A number the page prints twice keeps its first item: a later mention at the start of a line is not a second item.
    if (seen.has(id)) continue;
    seen.add(id);
    const begin = (mark.index ?? 0) + mark[0].length;
    const next = marks[at + 1]?.index ?? text.length;
    const heading = text.indexOf(HEADING, begin);
    const raw = text.slice(begin, heading >= 0 && heading < next ? heading : next);
    const lines = raw.split("\n").map((line) => line.replace(/\s+/g, " ").trim()).filter((line) => line !== "");
    // "05 May 2022 – Source #4"; a range ("28 to 29 August 2012", "10-11 August 2015") takes its first day, and the month is the word before the year.
    const dated = /^(\d{1,2})(?:\s*(?:-|–|to)\s*\d{1,2})?(?: [A-Za-z]+)*? ([A-Za-z]+) (\d{4})\s*[–-]\s*Source #(\d+)/.exec(lines[0] ?? "");
    const body = lines.join("\n");
    items.push({ id, date: dated ? isoDate(dated[1] ?? "", dated[2] ?? "", dated[3] ?? "") : null, source: dated ? Number(dated[4]) : null, text: body, sha256: sha256(body) });
  }
  return items;
}

/** The card references in an item's text. */
export function refsIn(text: string): CardRef[] {
  const refs: CardRef[] = [];
  for (const match of text.matchAll(/\[((?:[A-Za-z]{1,7} \d{1,3}[ab]?)(?:\s*\/\s*[A-Za-z]{1,7} \d{1,3}[ab]?)*)\]/g)) {
    const parts = (match[1] ?? "").split("/").map((part) => {
      const [set = "", number = ""] = part.trim().split(" ");
      return { set, number: Number.parseInt(number, 10) };
    });
    refs.push({ ref: match[1] ?? "", parts, before: text.slice(Math.max(0, (match.index ?? 0) - 80), match.index ?? 0) });
  }
  return refs;
}
