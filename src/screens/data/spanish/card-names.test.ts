// The card lists in Spanish (docs/architecture.md, Spanish card text): the names the screens show, sort and search by, read from the built catalog, and what stays English.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, describe, expect, it, vi } from "vitest";
// @ts-expect-error react-dom ships no types here, and a test alone renders with it.
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";

import { temporaryCatalog } from "../../../../test/harness/temp-catalog.ts";
import { cardNamesSource, shownNameNow, shownNameOf, spanishCompare, useShownName, useSpanishSearch } from "../../../play/cards/spanish/card-names.ts";
import { tableSettings } from "../../../ui/table-settings.ts";
import { sortedSide } from "../../deck/editor-cards.ts";
import { addDraftCard, announceDraftChange, getDeckDraft, startNewDeck } from "../../deck/draft.ts";
import { deckExportText, exportFaces } from "../../deck/export-text.ts";
import { emptyDeckListFilter, filterDecks } from "../../deck/list.ts";
import { matchCard, searchIndexOf, spanishRow } from "../../pool/card-search.ts";
import { englishNameCodes, inShownOrder, sortPool } from "../../pool/filter.ts";
import { spanishNamesOf, spanishWordsOf } from "./card-names.ts";
import { getToast } from "../../kit/toast.ts";
import { clickWords } from "../../../ui/web/click-words.ts";

const catalog = drizzle(new Database(temporaryCatalog(), { readonly: true }));
const before = tableSettings.getState().settings;
const cardText = (cardTextLanguage: "en" | "es") => tableSettings.setState({ settings: { ...before, cardTextLanguage } });
const source = { names: () => spanishNamesOf(catalog), words: () => spanishWordsOf(catalog) };

afterEach(() => {
  tableSettings.setState({ settings: before });
  cardNamesSource.setState({ names: null, words: null });
});

describe("the bulk read of card_words", () => {
  it("gives every Spanish name by code, and keeps it", () => {
    const names = spanishNamesOf(catalog);
    expect(names.get("01089")).toBe("Orcos de Dol Guldur");
    expect(names.size).toBeGreaterThan(1000);
    expect(spanishNamesOf(catalog)).toBe(names);
  });

  it("gives the text with the Shadow effect for the search", () => {
    expect(spanishWordsOf(catalog).get("01089")?.text).toContain("Sombra:");
  });
});

describe("search", () => {
  const row = { name: "Steward of Gondor", traits: "Title.", text: "Attach to a hero." };
  const spanish = { name: "Senescal de Gondor", traits: "Título.", text: "Vincula a un héroe. Añade recursos." };

  it("finds a card by its English and its Spanish name, accents and case ignored", () => {
    const index = searchIndexOf(row, spanish);
    for (const query of ["steward", "SENESCAL", "senescal de gondor", "titulo", "anade", "heroe"]) expect(matchCard(index, query), query).not.toBeNull();
    expect(matchCard(index, "steward of gondor")).toBe(0);
    expect(matchCard(index, "Senescal de Gondor")).toBe(0);
  });

  it("finds no Spanish word with English card text", () => {
    expect(matchCard(searchIndexOf(row), "senescal")).toBeNull();
  });

  it("finds a deck by a hero's Spanish name", () => {
    const decks = [{ name: "One", heroes: ["x"], cards: [], side: [] }];
    const heroes = new Map([["x", { name: "Gimli", sphereCode: null, traits: null, threat: 11, typeCode: "hero" }]]);
    const filter = { ...emptyDeckListFilter, query: "gimlí hijo" };
    expect(filterDecks(decks as never, filter, heroes as never, () => true, new Set(), new Map([["x", "Gimli hijo de Glóin"]]))).toHaveLength(1);
    expect(filterDecks(decks as never, filter, heroes as never, () => true)).toHaveLength(0);
  });
});

describe("search by type, sphere and symbol", () => {
  const row = { name: "Steward of Gondor", traits: "Title.", text: "Gain [willpower].", typeCode: "attachment", typeName: "Attachment", sphereName: "Leadership" };

  it("takes the Spanish words with Spanish card text only", () => {
    const es = searchIndexOf(row, { name: "Senescal de Gondor", traits: "Título.", text: "Añade [willpower]." });
    for (const query of ["vinculada", "liderazgo", "voluntad", "leadership", "attachment", "willpower"]) expect(matchCard(es, query), query).not.toBeNull();
    for (const query of ["vinculada", "liderazgo", "voluntad"]) expect(matchCard(searchIndexOf(row), query), query).toBeNull();
    const heroRow = { name: "Gimli", traits: null, typeCode: "hero", typeName: "Hero", sphereName: "Lore" };
    const bare = searchIndexOf(heroRow, spanishRow(new Map(), "x"));
    for (const query of ["héroe", "saber"]) expect(matchCard(bare, query), query).not.toBeNull();
    expect(spanishRow(undefined, "x")).toBeUndefined();
  });

  it("marks a row found by its English name alone", () => {
    const words = new Map([["1", { name: "Senescal de Gondor", traits: null, text: null }]]);
    const pool = [{ code: "1", name: "Steward of Gondor", traits: null }];
    const codes = (query: string) => [...englishNameCodes(pool, query, () => words)];
    expect(codes("steward")).toEqual(["1"]);
    for (const query of ["senescal", "gondor", ""]) expect(codes(query), query).toEqual([]);
    expect([...englishNameCodes(pool, "steward", null)]).toEqual([]);
  });
});

describe("a card's name in a sentence", () => {
  it("is not reworded on the web: a toast of the deck says its words are printed", () => {
    // "Le Toca al Saqueador" (22024) holds the Spanish word the web turns into "Haz clic en".
    expect(clickWords("Añadido Le Toca al Saqueador", "es")).not.toContain("Le Toca");
    announceDraftChange({ ok: false, text: "Le Toca al Saqueador: x" });
    expect(getToast()?.printed).toBe(true);
  });
});

describe("order", () => {
  const cards = [{ code: "1", name: "Zebra" }, { code: "2", name: "Nzz" }, { code: "3", name: "Ñaa" }, { code: "4", name: "Oak" }];

  it("puts ñ after n and before o in Spanish", () => {
    const names = new Map([["1", "Oso"], ["2", "Nuez"], ["3", "Ñandú"], ["4", "Árbol"]]);
    expect(sortPool(cards, names).map((card) => names.get(card.code))).toEqual(["Árbol", "Nuez", "Ñandú", "Oso"]);
    expect(["Ñu", "Oso", "Nuez"].sort(spanishCompare)).toEqual(["Nuez", "Ñu", "Oso"]);
    const side = cards.map((card) => ({ ...card, count: 1, shownName: names.get(card.code)! }));
    expect(sortedSide(side).sorted.map((card) => card.shownName)).toEqual(["Árbol", "Nuez", "Ñandú", "Oso"]);
  });

  it("does not count the mark a Spanish name opens with", () => {
    expect(["Bardo", "¡Al Mar!", "Acuerdo"].sort(spanishCompare)).toEqual(["Acuerdo", "¡Al Mar!", "Bardo"]);
  });

  it("keeps the English rows as they are with English card text", () => {
    expect(inShownOrder(cards, null)).toBe(cards);
    expect(shownNameOf(null)("1", "Zebra")).toBe("Zebra");
  });
});

describe("the card text setting", () => {
  it("is read by an open list when it changes, and reads no words while English", () => {
    const names = vi.fn(source.names);
    cardNamesSource.setState({ ...source, names });
    const spies = [vi.spyOn(tableSettings, "getInitialState").mockImplementation(tableSettings.getState), vi.spyOn(cardNamesSource, "getInitialState").mockImplementation(cardNamesSource.getState)];
    const Probe = () => createElement("p", null, useShownName()("01089", "Dol Guldur Orcs"), useSpanishSearch() ? " +search" : "");
    try {
      cardText("en");
      expect(renderToStaticMarkup(createElement(Probe))).toBe("<p>Dol Guldur Orcs</p>");
      expect(shownNameNow("01089", "Dol Guldur Orcs")).toBe("Dol Guldur Orcs");
      expect(names).not.toHaveBeenCalled();
      cardText("es");
      expect(renderToStaticMarkup(createElement(Probe))).toBe("<p>Orcos de Dol Guldur +search</p>");
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
  });
});

describe("what is saved and exported", () => {
  it("keeps codes and English names while the card text is Spanish", () => {
    cardNamesSource.setState(source);
    cardText("es");
    startNewDeck();
    const added = addDraftCard({ code: "01073", name: "Gandalf", typeCode: "ally", deckLimit: 3 });
    const steward = addDraftCard({ code: "01026", name: "Steward of Gondor", typeCode: "attachment", deckLimit: 3 });
    expect(steward.text).toContain(spanishNamesOf(catalog).get("01026")!);
    expect(added.ok).toBe(true);
    const draft = getDeckDraft();
    expect(draft.cards).toContainEqual({ code: "01026", count: 1 });
    const text = deckExportText({ name: "Deck", heroes: [], cards: draft.cards, side: [] }, exportFaces(catalog, ["01026", "01073"]));
    expect(text).toContain("Steward of Gondor");
    expect(text).not.toContain(spanishNamesOf(catalog).get("01026")!);
  });
});
