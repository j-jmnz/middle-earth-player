import { describe, expect, it } from "vitest";

import octgnJson from "../../../data/decks/octgn.json";
import { deckExportText, type ExportFace } from "./export-text";
import { DECK_FILE_MAX_BYTES, deckFileRefusal, readDeckFile, type DeckFileResult, type FileCard } from "./import-file";

// A few cards as the catalog gives them (import-file-cards.ts): two allies named Gandalf, two Aragorn heroes, a name with an accent and a
// right single quote, and a Messenger of the King stand-in.
const CARDS: readonly FileCard[] = [
  { code: "01073", name: "Gandalf", typeCode: "ally", packNames: ["Core Set"] },
  { code: "65001", name: "Gandalf", typeCode: "ally", packNames: ["Over Hill and Under Hill"] },
  { code: "01001", name: "Aragorn", typeCode: "hero", packNames: ["Core Set"] },
  { code: "04001", name: "Aragorn", typeCode: "hero", packNames: ["The Watcher in the Water"] },
  { code: "01005", name: "Éowyn", typeCode: "hero", packNames: ["Core Set"] },
  { code: "02004", name: "Steward of Gondor", typeCode: "attachment", packNames: ["Core Set"] },
  { code: "06014", name: "Gléowine", typeCode: "ally", packNames: ["Core Set"] },
  { code: "13044", name: "Elrond's Counsel", typeCode: "event", packNames: ["The Watcher in the Water"] },
  { code: "9901014", name: "(MotK) Faramir", typeCode: "hero", packNames: ["Messenger of the King Allies"] },
];

function deckOf(result: DeckFileResult) {
  if ("refusal" in result) throw new Error(`refused: ${result.refusal}`);
  return result.deck;
}

const read = (name: string, text: string, cards: readonly FileCard[] = CARDS) => readDeckFile(name, text, text.length, cards);

describe("a RingsDB text file", () => {
  it("reads the name, each card by name and pack, and the side deck", () => {
    const text = [
      "Aragorn's Allies",
      "",
      "Packs: From Core Set to The Watcher in the Water",
      "",
      "Heroes (2)",
      "1x Aragorn (The Watcher in the Water)",
      "1x Eowyn (Core Set)",
      "Allies (1)",
      "3x Gandalf (Over Hill and Under Hill)",
      "Events (1)",
      "2x Elrond’s Counsel (The Watcher in the Water)",
      "Sideboard",
      "1x Steward of Gondor (Core Set)",
    ].join("\r\n");
    const deck = deckOf(read("deck.txt", text));
    expect(deck.body).toEqual({ name: "Aragorn's Allies", heroes: {}, slots: { "04001": 1, "01005": 1, "65001": 3, "13044": 2 }, side: { "02004": 1 } });
    expect(deck.unknown).toEqual([]);
    expect(deck.names.get("65001")).toBe("Gandalf");
  });

  it("tells two cards of one name apart by the section when the line names no pack, and adds up repeated lines", () => {
    const deck = deckOf(read("x.txt", "My deck\nHero (1)\n1 Aragorn\nAlly (2)\n2x Gandalf\n1x Gandalf"));
    expect(deck.body.slots).toEqual({ "01001": 1, "01073": 3 });
  });

  it("names the lines it cannot find, and takes a Messenger of the King stand-in by its name", () => {
    const deck = deckOf(read("x.txt", "Deck: Fellowship\n1x (MotK) Faramir (Messenger of the King Allies)\n3x Unknown Card (Some Pack)"));
    expect(deck.body.name).toBe("Fellowship");
    expect(deck.body.slots).toEqual({ "9901014": 1 });
    expect(deck.unknown).toEqual(["Unknown Card"]);
  });

  it("reads back what the app's own text export writes", () => {
    const faces = new Map<string, ExportFace>(
      CARDS.filter((card) => card.code !== "9901014").map((card) => [card.code, { name: card.name, typeCode: card.typeCode, packName: card.packNames[0] ?? "", packOrder: [1, 1] as const, quantity: 3 }]),
    );
    const text = deckExportText({ name: "Round trip", heroes: ["01001", "01005"], cards: [{ code: "65001", count: 2 }, { code: "13044", count: 3 }], side: [{ code: "06014", count: 1 }] }, faces);
    const deck = deckOf(read("x.txt", text));
    expect(deck.body).toEqual({ name: "Round trip", heroes: {}, slots: { "01001": 1, "01005": 1, "65001": 2, "13044": 3 }, side: { "06014": 1 } });
  });
});

describe("an OCTGN deck file", () => {
  // A real id from data/decks/octgn.json, and the code it names.
  const [guid, code] = Object.entries(octgnJson as Record<string, string>)[0] ?? ["", ""];
  const cards: readonly FileCard[] = [...CARDS, { code, name: "Known by id", typeCode: "ally", packNames: ["Some Pack"] }];

  it("reads each card by its OCTGN id, the side deck from the Sideboard section and the name from the file name", () => {
    const text = `<?xml version="1.0" encoding="utf-8" standalone="yes"?>
<deck game="a21af4e8-be4b-4cda-a6b6-534f9717391f">
  <section name="Hero" shared="False">
    <card qty="1" id="no-such-id">&#201;owyn</card>
  </section>
  <section name="Ally" shared="False">
    <card qty="2" id="${guid.toUpperCase()}">A name RingsDB wrote</card>
    <card qty="1" id="no-such-id">Gandalf</card>
  </section>
  <section name="Sideboard" shared="False">
    <card qty='1' id="no-such-id">Steward of Gondor</card>
  </section>
  <section name="Event" shared="False">
    <card qty="1" id="no-such-id">Nothing &amp; Nobody</card>
  </section>
  <notes><![CDATA[]]></notes>
</deck>`;
    const deck = deckOf(read("C:\\Decks\\Rohan Riders.o8d", text, cards));
    expect(deck.body.name).toBe("Rohan Riders");
    // An id the map lacks falls back to the name and the section's type.
    expect(deck.body.slots).toEqual({ "01005": 1, [code]: 2, "01073": 1 });
    expect(deck.body.side).toEqual({ "02004": 1 });
    expect(deck.unknown).toEqual(["Nothing & Nobody"]);
  });

  // Faramir (Core Set) shares his id with his Messenger of the King stand-in, 9901014; the contract has no player back.
  const FARAMIR = "51223bd0-ffd1-11df-a976-0801200c9014";
  const CONTRACT = "1200dd24-3d0a-485d-baa3-6eac91f87779";

  it("maps an id a stand-in shares to the ally, and holds the contracts", () => {
    const map = octgnJson as Record<string, string>;
    expect(map[FARAMIR]).toBe("01014");
    expect(map[CONTRACT]).toBe("22134");
    expect(Object.values(map).filter((value) => value.startsWith("99"))).toEqual([]);
  });

  it("takes the stand-in for a name RingsDB tags (MotK), and the ally for the same id untagged", () => {
    const withFaramir: readonly FileCard[] = [
      ...CARDS,
      { code: "01014", name: "Faramir", typeCode: "ally", packNames: ["Core Set"] },
      { code: "22134", name: "Messenger of the King", typeCode: "contract", packNames: ["The Land of Sorrow"] },
    ];
    const text = `<deck game="a21af4e8-be4b-4cda-a6b6-534f9717391f">
  <section name="Hero" shared="False">
    <card qty="1" id="${CONTRACT}">Messenger of the King</card>
    <card qty="1" id="${FARAMIR}">(MotK) Faramir</card>
  </section>
  <section name="Ally" shared="False">
    <card qty="1" id="${FARAMIR}">Faramir</card>
  </section>
</deck>`;
    const deck = deckOf(read("motk.o8d", text, withFaramir));
    expect({ ...deck.body.heroes, ...deck.body.slots }).toEqual({ "22134": 1, "9901014": 1, "01014": 1 });
  });
});

describe("a file a reader could trip on", () => {
  it("keeps a name that starts with a number, and an entity past the last character as written", () => {
    expect(deckOf(read("deck.txt", "3 Hunters of Rohan\n\nAllies (1)\n3x Gandalf (Core Set)\n")).body.name).toBe("3 Hunters of Rohan");
    const octgn = `<deck><section name="Ally"><card qty="1" id="none">Gandalf&#x110000;</card><card qty="1" id="none">Gandalf</card></section></deck>`;
    expect(deckOf(read("deck.o8d", octgn)).unknown).toEqual(["Gandalf&#x110000;"]);
  });

  it("refuses a side deck alone, whatever the kind of file", () => {
    expect(read("side.txt", "Side only\n\nSideboard\n\n1x Gandalf (Core Set)\n")).toEqual({ refusal: "empty" });
    expect(read("side.json", JSON.stringify({ name: "Side only", heroes: {}, slots: {}, sideslots: { "01073": 1 } }))).toEqual({ refusal: "empty" });
  });
});

describe("a RingsDB JSON file", () => {
  it("reads it as the online import reads RingsDB's answer", () => {
    const deck = deckOf(read("deck.json", JSON.stringify({ name: "From the API", heroes: { "01001": 1 }, slots: { "01001": 1, "01073": 3 }, sideslots: [] })));
    expect(deck.body).toEqual({ name: "From the API", heroes: { "01001": 1 }, slots: { "01001": 1, "01073": 3 } });
    // The catalog names its cards, for the toast's dropped ones.
    expect(deck.names.get("01073")).toBe("Gandalf");
  });
});

describe("a file that gives no deck", () => {
  it("refuses a file that is too large, not a deck, empty, or names no card the app has", () => {
    expect(readDeckFile("big.txt", "", DECK_FILE_MAX_BYTES + 1, CARDS)).toEqual({ refusal: "too-large" });
    expect(read("notes.txt", "Shopping list\nmilk\nbread")).toEqual({ refusal: "not-a-deck" });
    expect(read("x.json", "{ not json")).toEqual({ refusal: "not-a-deck" });
    expect(read("x.json", JSON.stringify({ name: "No cards", heroes: {}, slots: {} }))).toEqual({ refusal: "empty" });
    expect(read("x.o8d", '<deck><section name="Hero"></section></deck>')).toEqual({ refusal: "empty" });
    expect(read("x.txt", "Deck\n3x Nothing Here (No Pack)")).toEqual({ refusal: "no-known-card" });
    for (const refusal of ["too-large", "not-a-deck", "empty", "no-known-card"] as const) expect(deckFileRefusal(refusal)).toMatch(/\.$/);
  });
});
