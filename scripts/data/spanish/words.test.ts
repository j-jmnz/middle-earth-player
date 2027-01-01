// data/cards-es.json (words.ts; docs/architecture.md, Spanish card text): what is shown, what is held back and why, and the committed file's held counts.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import type { Card } from "../../../src/catalog/card-facts.ts";
import { loadCards } from "../load-cards.ts";
import { DATA_DIR } from "../paths.ts";
import type { SpanishTextRow } from "../sources/spanish-text-parse.ts";
import { readSpanishText } from "../sources/spanish-text.ts";
import { numbersOf, signedNumbers, spanishIcons } from "./checks.ts";
import { NO_OVERRIDES, spanishOverridesSchema, type SpanishOverrides } from "./overrides.ts";
import { buildSpanishWords, fieldsOf, spelled, type SpanishCard } from "./words.ts";

const cards = loadCards();
const byCode = new Map(cards.map((card) => [card.code, card]));
const card = (code: string, change: Partial<Card> = {}): Card => ({ ...(byCode.get("01096") as Card), code, hasErrata: false, errata: null, text: "Draw 2 cards.", shadowText: null, back: null, ...change });
const row = (code: string, change: Partial<SpanishTextRow> = {}): SpanishTextRow => ({ code, folder: "encounter", name: "Rey (x3)", nameB: "Rey (x3)", traits: "", blocks: ["Roba 2 cartas."], errata: false, ...change });
const build = (list: Card[], rows: SpanishTextRow[], overrides: Partial<SpanishOverrides> = {}, errata: string[] = []) =>
  buildSpanishWords({ cards: list, rows, overrides: { ...NO_OVERRIDES, ...overrides }, errata: new Set(errata) });

describe("buildSpanishWords", () => {
  it("shows the name without its copies, the text and the traits of the table", () => {
    const [entry] = build([card("99001")], [row("99001")], { traits: { Creature: "Criatura", Spider: "Araña" } });
    expect(entry).toEqual({ code: "99001", name: "Rey", traits: "Criatura. Araña.", text: "Roba 2 cartas." });
  });

  it("shows no trait when one has no word", () => {
    expect(build([card("99001")], [row("99001")], { traits: { Creature: "Criatura" } })[0]?.traits).toBeUndefined();
  });

  it("keeps the name of a card whose text fails a check, and of one with errata", () => {
    expect(build([card("99001")], [row("99001", { blocks: ["Roba 3 cartas."] })])[0]).toEqual({ code: "99001", name: "Rey", held: ["numbers"] });
    expect(build([card("99001", { hasErrata: true })], [row("99001")])[0]?.held).toEqual(["errata"]);
    expect(build([card("99001")], [row("99001")], {}, ["99001"])[0]?.held).toEqual(["errata"]);
    expect(build([card("99001")], [row("99001", { errata: true })])[0]?.held).toEqual(["errata"]);
  });

  it("gives a card with no record its twin's words, and says so", () => {
    const [, second] = build([card("99001"), card("99002")], [row("99001")]);
    expect(second).toMatchObject({ code: "99002", from: "99001", name: "Rey", text: "Roba 2 cartas." });
    expect(build([card("99002", { text: "Draw 4 cards." })], [row("99001")])[0]).toEqual({ code: "99002", noName: "no record", held: ["no record"] });
  });

  it("applies corrections, allows and holds", () => {
    const corrections = [{ code: "99001", field: "text" as const, from: "3", to: "2", reason: "typo" }];
    expect(build([card("99001")], [row("99001", { blocks: ["Roba 3 cartas."] })], { corrections })[0]?.text).toBe("Roba 2 cartas.");
    const allow = [{ code: "99001", checks: ["numbers" as const], reason: "read" }];
    expect(build([card("99001")], [row("99001", { blocks: ["Roba 3 cartas."] })], { allow })[0]?.text).toBe("Roba 3 cartas.");
    const hold = [{ code: "99001", part: "name" as const, reason: "wrong" }];
    expect(build([card("99001")], [row("99001")], { hold })[0]).toEqual({ code: "99001", noName: "read: wrong", text: "Roba 2 cartas." });
  });

  it.each<[string, Partial<SpanishOverrides>]>([
    ["a misspelling no record holds", { spelling: { nada: "x" } }],
    ["a correction that matches nothing", { corrections: [{ code: "99001", field: "text", from: "nada", to: "x", reason: "r" }] }],
    ["an allow that passes nothing", { allow: [{ code: "99001", checks: ["numbers"], reason: "r" }] }],
    ["a code of no card", { hold: [{ code: "00000", part: "text", reason: "r" }] }],
  ])("refuses %s", (_, overrides) => {
    expect(() => build([card("99001")], [row("99001")], overrides)).toThrow(/overrides-es/);
  });

  it("puts a misspelt word right in every text, its first letter kept, and no name", () => {
    const [entry] = build([card("99001")], [row("99001", { name: "Apra", blocks: ["Apra robar 2 cartas, apra."] })], { spelling: { apra: "para" } });
    expect(entry).toMatchObject({ name: "Apra", text: "Para robar 2 cartas, para." });
  });

  it("takes a card's own trait word", () => {
    const corrections = [{ code: "99001", field: "traits" as const, from: "Criatura.", to: "Bestia.", reason: "printed" }];
    expect(build([card("99001")], [row("99001")], { traits: { Creature: "Criatura", Spider: "Araña" }, corrections })[0]?.traits).toBe("Bestia. Araña.");
  });

  it("refuses a hold on a text a check holds already", () => {
    const hold = [{ code: "99001", part: "text" as const, reason: "read" }];
    expect(() => build([card("99001")], [row("99001", { blocks: ["Roba 3 cartas."] })], { hold })).toThrow(/holds without it/);
  });

  it("holds a text whose blocks it cannot place", () => {
    expect(build([card("99001")], [row("99001", { blocks: ["Roba 2 cartas.", "", "Más."] })])[0]?.held).toEqual(["sides"]);
  });

  it("splits a quest's sides and a shadow effect written in the one block", () => {
    expect(fieldsOf({ type: "quest", text: "a", shadowText: null, back: null }, { blocks: ["A.", "B."], folder: "encounter" })).toEqual({ text: "A.", shadow: "", textB: "B.", sides: false });
    expect(fieldsOf({ type: "enemy", text: "a", shadowText: "s", back: null }, { blocks: ["Ataca.\n<b>Sombra:</b> Más."], folder: "encounter" })).toEqual({ text: "Ataca.", shadow: "<b>Sombra:</b> Más.", textB: "", sides: false });
  });
});

describe("the committed files", () => {
  const read = <T>(name: string): T => JSON.parse(readFileSync(path.join(DATA_DIR, name), "utf8")) as T;
  const words = read<SpanishCard[]>("cards-es.json");
  const overrides = spanishOverridesSchema.parse(read("overrides-es.json"));

  it("name official cards only, each once", () => {
    const official = cards.filter((entry) => entry.origin === undefined).map((entry) => entry.code);
    expect(words.map((entry) => entry.code).sort()).toEqual(official.sort());
  });

  it("have a word for traits of ours only", () => {
    const traits = new Set(cards.flatMap((entry) => entry.traits));
    expect(Object.keys(overrides.traits).filter((trait) => !traits.has(trait))).toEqual([]);
  });

  it("respell no number, symbol or card name", () => {
    const plain = (text: string) => [numbersOf(text), signedNumbers(text), spanishIcons(text)];
    for (const record of readSpanishText()) {
      for (const block of record.blocks) expect(plain(spelled(block, overrides.spelling)), record.code).toEqual(plain(block));
    }
    const named = new Set([...cards.map((entry) => entry.name), ...words.map((entry) => entry.name ?? "")].flatMap((name) => name.toLowerCase().match(/\p{L}+/gu) ?? []));
    expect(Object.keys(overrides.spelling).filter((word) => named.has(word))).toEqual([]);
  });

  // A count here only falls. A new official card with no record raises "no record": read why, then move the number.
  it("hold back no more than they did", () => {
    const count = (reason: string) => words.filter((entry) => entry.held?.includes(reason)).length;
    const ceilings: Record<string, number> = { errata: 61, missing: 17, "no record": 945, labels: 28, keywords: 3, numbers: 34, icons: 22, markup: 51, read: 1 };
    for (const [reason, ceiling] of Object.entries(ceilings)) expect(count(reason), reason).toBeLessThanOrEqual(ceiling);
    expect(words.filter((entry) => entry.held).length).toBeLessThanOrEqual(1129);
  });
});
