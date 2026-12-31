import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import type { Card } from "../../src/catalog/card-facts.ts";
import type { RuleEntry } from "./rules/spans.ts";
import { loadCards } from "./load-cards.ts";
import { DATA_DIR } from "./paths.ts";

// An erratum replaces its card's printed wording (docs/brief.md, Data sources); the game follows it only because the source text has it applied. The FAQ's errata section is in data/rules as one span per card
// (`faq.errata.<card code>`; the Core Set rulebook's is `faq.errata.core-rulebook-quest-phase`, which names no card). This test reads each erratum's
// "Should read" wording from the span and finds it in the card's `text` (its other side's and its shadow text too), compared with quotes, tags,
// dashes and whitespace made alike (a space before punctuation dropped) and icons as words. A difference is a finding for the user, not for this test to fix: it is listed at its
// code with its reason, none may be added, and an entry the card no longer differs on is stale and goes. An erratum with no wording to compare
// (a clarification, "Omit the parenthetical") and a card that is not in data/cards are counted, not compared.
const DIFFERENCES: Readonly<Record<string, string>> = {
  "03003": "punctuation: the card has no comma before the last icon (\"[tactics] or [spirit]\"); the erratum has one",
  "131013": "wording: the card says \"Discard Thrór's Map\", the erratum (FAQ 1.9, 2017) \"Exhaust Thrór's Map\"; the game plays the later official printing (Dwarves of Durin, later Over Hill and Under Hill), which the FAQ never recorded (docs/brief.md, Player card readings)",
  "06157": "punctuation: the card has no comma before \"or reveals\"; the erratum has one",
  "300071": "wording: the card prints \"add 1 progress to the main quest ... Then, raise\" (the ledger was read from the picture); the erratum of 16 December 2026 has the progress bypass the active location and drops \"Then\" (alep.errata.300071)",
  "309043": "wording: the card prints \"give X Isengard characters\" (the ledger was read from the picture); the erratum of 16 December 2026 has \"give up to X different Isengard characters\" (alep.errata.309043)",
  "500022": "wording: the card prints \"reveal an equal number\" (the ledger was read from the picture); the erratum of 16 November 2023 has the first player place the progress and reveal the cards (alep.errata.500022)",
  "501040": "wording: the card prints \"must investigate rumors\"; the erratum of 25 May 2023 has \"investigates rumors\" (alep.errata.501040)",
  "503052": "wording: the card prints \"makes an immediate attack. The ready character with the most poison tokens must be declared as the defender and exhausted.\" (the ledger was read from the picture); the erratum (alep.errata.503052) has \"against the ready character with the most poison tokens\"",
  "505042": "wording: the card prints \"After you engage a Brigand enemy, either retreat 2\" (the ledger was read from the picture); the erratum of 18 December 2025 has \"After a player engages ... they either retreat 2\" (alep.errata.505042; the page prints no closing quote, so the quoted wording runs on into ALeP's Note)",
  "144067": "wording: the card (the campaign card, LoS 67) reads \"change hero cards without\"; the erratum \"change hero cards he controls without\"; the ledger was read from the scan, and each player changes only their own heroes in either wording. No later printing was found online",
};

const entries = JSON.parse(readFileSync(path.join(DATA_DIR, "rules", "entries.json"), "utf8")) as RuleEntry[];
// A publisher's own errata document is imported the same way, one span per card: `<publisher id>.errata.<card code>` (docs/brief.md, Data sources, Fan-made content).
const ERRATUM_ID = /^[a-z0-9]+\.errata\.([0-9a-z]+)$/;
const errata = entries.filter((entry) => ERRATUM_ID.test(entry.id));
const cards = new Map(loadCards().map((card) => [card.code, card]));

// The FAQ prints the sphere and icon glyphs as letters of its font (Ì Î Ï Ê); they cannot be told apart, so a quote that has one is compared with every icon left out.
const GLYPHS = /[ÌÎÏÊ]/g;

/** The words of a text with quotes, dashes, tags and whitespace made alike; `[icon]` kept as its word, or dropped when `icons` is false. */
function normalized(text: string, icons = true): string {
  return text
    .replace(/<[^>]+>/g, " ")
    .replace(/\[([^\]]+)\]/g, icons ? " $1 " : " ")
    .replace(GLYPHS, " ")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/\s+/g, " ")
    .replace(/ ([:;,.!?])/g, "$1")
    .trim()
    .toLowerCase();
}

/** What an erratum span says the card should read: its quoted wording in pieces (a `...` splits it), and a title when it gives one. */
function wording(text: string): { pieces: string[]; hasGlyph: boolean; title: string | null } {
  const read = /should (?:read|have the text):\s*[“"]([\s\S]*?)[”"](?:\s|$)/i.exec(text.replace(/Title should read:[\s\S]*?\n/i, ""));
  const title = /title should read:\s*[“"]([^”"]*)[”"]/i.exec(text)?.[1] ?? null;
  const raw = read?.[1] ?? "";
  return { pieces: raw.split(/\.\.\.|…/).map((piece) => piece.trim()).filter((piece) => piece.length > 0), hasGlyph: /[ÌÎÏÊ]/.test(raw), title };
}

function printed(card: Card): string[] {
  return [card.text, card.back?.text, card.shadowText].filter((text): text is string => typeof text === "string" && text.length > 0);
}

/** Whether each part occurs in the value, each after the end of the one before. */
function inOrder(value: string, parts: readonly string[]): boolean {
  let at = 0;
  for (const part of parts) {
    const found = value.indexOf(part, at);
    if (found < 0) return false;
    at = found + part.length;
  }
  return true;
}

/** The pieces of the erratum the card's printed text does not hold, in order. */
function missing(card: Card, text: string): string[] {
  const { pieces, hasGlyph, title } = wording(text);
  const out: string[] = [];
  const icons = !hasGlyph;
  const have = printed(card).map((value) => normalized(value, icons));
  // `[name]` stands for the card's own name, which a back with no name or a differently named side does not give: the words around it are compared, in order, with any text between them.
  for (const piece of pieces) {
    const parts = piece.split(/\[name\]/i).map((part) => normalized(part.trim(), icons)).filter((part) => part.length > 0);
    if (!have.some((value) => inOrder(value, parts))) out.push(piece);
  }
  if (title !== null && normalized(card.name) !== normalized(title)) out.push(`title ${title}`);
  return out;
}

const codeOf = (id: string): string => ERRATUM_ID.exec(id)?.[1] ?? "";

const compared = errata.flatMap((entry) => {
  const card = cards.get(codeOf(entry.id));
  const { pieces, title } = wording(entry.text);
  return card && (pieces.length > 0 || title !== null) ? [{ entry, card }] : [];
});
const found = new Map(compared.map(({ entry, card }) => [codeOf(entry.id), missing(card, entry.text)] as const).filter(([, parts]) => parts.length > 0));

describe("errata spans", () => {
  it("holds the FAQ's card errata, each span on the FAQ's errata pages", () => {
    expect(errata.length).toBeGreaterThan(40);
    for (const entry of entries.filter((item) => item.id.startsWith("faq.errata."))) expect([2, 3, 4], entry.id).toContain(entry.page);
  });

  it("reads a publisher's errata spans like the FAQ's, and not a span that names no card", () => {
    expect(codeOf("faq.errata.01012")).toBe("01012");
    expect(codeOf("alep.errata.9001")).toBe("9001");
    expect(codeOf("faq.errata.core-rulebook-quest-phase")).toBe("");
  });

  it("reads a quoted wording, a title and a clarification", () => {
    expect(wording("Beravor\nCORE 12\nShould read: “Action: Exhaust Beravor to\nchoose a player.”")).toMatchObject({ pieces: ["Action: Exhaust Beravor to\nchoose a player."], title: null });
    expect(wording("Love\nShould read: “Response: After a Song...” ").pieces).toEqual(["Response: After a Song"]);
    expect(wording('O Elbereth! D 132\nTitle should read: “A Elbereth! Gilthoniel!”\nShould read: “Response: After...”')).toMatchObject({ pieces: ["Response: After"], title: "A Elbereth! Gilthoniel!" });
    expect(wording("Thalin\nCORE 6\nWhen an enemy card is revealed, Thalin’s ability resolves first.").pieces).toEqual([]);
  });

  it("finds the erratum's wording in the card's text, the listed cards at their reason", () => {
    expect(compared.length).toBeGreaterThan(25);
    const unlisted = [...found].filter(([code]) => !(code in DIFFERENCES)).map(([code, parts]) => `${code} ${cards.get(code)?.name}: the card does not read "${parts.join('", "')}"`);
    expect(unlisted).toEqual([]);
  });

  // The picture sync takes a card's corrected picture only when the card is marked (sources/jvzijp.ts, jvzijpFile); Hall of Beorn leaves some unmarked, and
  // the app showed their first printing (issue #764). A publisher's own cards have one picture each, so only the FAQ's errata are read.
  it("marks every card the FAQ rewords as a card with errata", () => {
    const unmarked = compared.filter(({ entry, card }) => entry.id.startsWith("faq.errata.") && !card.hasErrata).map(({ card }) => `${card.code} ${card.name}`);
    expect(unmarked, "add hasErrata to data/overrides.json").toEqual([]);
  });

  it("lists in DIFFERENCES only cards that still differ", () => {
    expect(Object.keys(DIFFERENCES).filter((code) => !found.has(code)), "remove the entry").toEqual([]);
  });

  it("tells a card that has the wording from one that does not", () => {
    const card = { name: "Beravor", text: "<b>Action:</b> Exhaust Beravor to choose a player. That player draws 2 cards. Limit once per round.", back: null, shadowText: null } as unknown as Card;
    const should = "Should read: “Action: Exhaust Beravor to choose\na player. That player draws 2 cards. Limit once per round.”";
    expect(missing(card, should)).toEqual([]);
    expect(missing({ ...card, text: "Exhaust Beravor to choose a player. That player draws 3 cards." } as Card, should)).toHaveLength(1);
  });

  it("compares the words around [name] and a tag before a colon", () => {
    const card = { name: "Road to Ruin", text: "When Revealed: x.", back: { text: "<b>Action</b>: Exhaust Folcwine to ready attached hero." }, shadowText: null } as unknown as Card;
    expect(missing(card, "Should read: “Action: Exhaust [name] to ready attached hero.”")).toEqual([]);
    expect(missing(card, "Should read: “Action: Exhaust [name] to ready attached enemy.”")).toHaveLength(1);
  });
});
