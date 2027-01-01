// The Spanish words the card page and the large view draw (card-words.ts, src/play/cards/spanish/card-words.ts; docs/architecture.md, Spanish card text), read from the built catalog.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { temporaryCatalog } from "../../../../test/harness/temp-catalog.ts";
import { cards } from "../../../catalog/schema.ts";
import type { PreviewCard } from "../../../play/cards/card-preview.tsx";
import { traitLine } from "../../../play/cards/card-text.ts";
import { inSpanish, shownWords } from "../../../play/cards/spanish/card-words.ts";
import { contractSides } from "../../../play/cards/contract-sides.ts";
import { notApplied } from "../../../play/cards/not-applied.ts";
import { cardWordsReader } from "./card-words.ts";

const catalog = drizzle(new Database(temporaryCatalog(), { readonly: true }));
const read = cardWordsReader(catalog);
const english = (code: string) => {
  const row = catalog.select({ name: cards.name, typeCode: cards.typeCode, text: cards.text, traits: cards.traits, backName: cards.backName }).from(cards).where(eq(cards.code, code)).get();
  if (!row) throw new Error(code);
  return row;
};
const preview = (code: string, over: Partial<PreviewCard> = {}): PreviewCard => ({ code, name: english(code).name, source: null, text: english(code).text, ...over });

describe("shownWords", () => {
  it("gives a card's Spanish name, traits and text", () => {
    const words = shownWords(english("01001"), read("01001"), "A");
    expect(words).toMatchObject({ name: "Aragorn", englishName: null, traits: "Dúnedain. Noble. Montaraz.", inEnglish: false });
    expect(words.text).toContain("<b>Respuesta:</b>");
  });

  it("puts the shadow effect after the text, and keeps the English name", () => {
    const words = shownWords(english("01089"), read("01089"), "A");
    expect(words.englishName).toBe("Dol Guldur Orcs");
    expect(words.text).toMatch(/^<b>Al ser revelada:<\/b>.*\n<b>Sombra:<\/b>/);
  });

  it("shows the whole English text under the Spanish name where no Spanish text is held", () => {
    const words = shownWords(english("01091"), read("01091"), "A");
    expect(words).toMatchObject({ text: english("01091").text, inEnglish: true, englishName: english("01091").name });
    expect(words.name).not.toBe(english("01091").name);
  });

  it("falls back to every English value for a card with no row, and says nothing under a card with no text", () => {
    const words = shownWords({ name: "Nobody", text: null }, { englishTraits: "Ent." }, "A");
    expect(words).toEqual({ name: "Nobody", englishName: null, traits: "Ent.", text: null, inEnglish: false });
  });

  it("reads each side of a quest card from its own row", () => {
    const a = shownWords(english("03074"), read("03074"), "A");
    const b = shownWords({ name: "Search for an Exit", text: "When Revealed: Return." }, read("03074"), "B");
    expect(a.text).toContain("Preparación.");
    expect(b.text).toContain("Un Enemigo del Más Allá");
    expect(b.text).not.toContain("Preparación.");
  });

  it("splits a two-sided contract's Spanish text as its English text is split", () => {
    const card = english("21074");
    const sides = contractSides(card.typeCode, card.text);
    const a = shownWords({ name: card.name, text: sides?.A }, read("21074"), "A");
    const b = shownWords({ name: card.name, text: sides?.B }, read("21074"), "B");
    expect(a.text).toContain("que no sean únicos");
    expect(a.text).not.toContain("Lado");
    expect(b.text).toContain("No puedes jugar Aliados ni poner en juego Aliados.");
    expect(b.text).not.toContain("que no sean únicos");
    // A view that shows both English sides together keeps both Spanish ones.
    expect(shownWords(card, read("21074"), "A").text).toContain("<b>Lado B.</b>");
  });

  it("keeps the English traits of a card with no Spanish ones", () => {
    const card = english("01001");
    expect(shownWords(card, { englishTraits: traitLine(card.traits) }, "A").traits).toBe("Dúnedain. Noble. Ranger.");
  });
});

describe("inSpanish", () => {
  it("renames the card, its title and its detail, and leaves what is parsed alone", () => {
    const name = english("01089").name;
    const card = preview("01089", { title: `${name} · 2 / 8`, detail: name, keywords: [], notApplied: notApplied("01089", "enemy", english("01089").text) });
    const shown = inSpanish(card, read);
    expect(shown).toMatchObject({ name: "Orcos de Dol Guldur", title: "Orcos de Dol Guldur · 2 / 8", detail: "Orcos de Dol Guldur" });
    expect({ text: shown.text, keywords: shown.keywords, notApplied: shown.notApplied }).toEqual({ text: card.text, keywords: card.keywords, notApplied: card.notApplied });
  });

  it("reads a side B card of its own by its card's code", () => {
    expect(inSpanish(preview("03074", { code: "03074~back", side: "B" }), read).spanish?.text).toContain("Un Enemigo del Más Allá");
  });

  it("names no card that lies facedown", () => {
    for (const hidden of [{ faceless: true }, { lostIsland: true }]) {
      const card = preview("01089", hidden);
      expect(inSpanish(card, read)).toBe(card);
    }
  });
});
