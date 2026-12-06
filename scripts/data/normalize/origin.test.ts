import { describe, expect, it } from "vitest";

import type { Card } from "../../../src/catalog/card-facts.ts";
import { loadCards } from "../load-cards.ts";
import { publisherByPack, publisherOfProduct, publisherProblems, stampCardOrigins, unpublishedPackProblems } from "./origin.ts";

const base = loadCards()[0] as Card;
const card = (code: string, ...packs: string[]): Card => ({ ...base, code, printings: packs.map((pack, number) => ({ pack, number })) });
const products = [
  { name: "Official Box", packs: ["OFF"] },
  { name: "Fan Box", packs: ["FAN"], publisher: "alep" as const },
];
const entry = (publisher: string | undefined, version?: string) => ({ publisher, ...(version ? { version } : {}) });

describe("origin on a built card", () => {
  it("stamps the publisher of the product's pack and the ledger's version of its set, and nothing on an official card", () => {
    const ledger = { byKey: new Map([["1.A", entry("alep", "2026-12-06")], ["2.A", entry("alep")]]) } as never;
    const out = stampCardOrigins([card("1", "FAN"), card("2", "FAN"), card("3", "FAN"), card("4", "OFF")], ledger, products);
    expect(out.map((one) => one.origin)).toEqual([{ publisher: "alep", version: "2026-12-06" }, { publisher: "alep" }, { publisher: "alep" }, undefined]);
  });

  it("drops RingsDB's picture path from a fan-made card and keeps an official card's", () => {
    const withPath = (code: string, pack: string): Card => ({ ...card(code, pack), imagesrc: `/bundles/cards/${code}.png` });
    const out = stampCardOrigins([withPath("1", "FAN"), withPath("4", "OFF")], { byKey: new Map() } as never, products);
    expect(out.map((one) => one.imagesrc)).toEqual([null, "/bundles/cards/4.png"]);
  });

  it("fails a card printed in a fan-made and an official pack, and a ledger entry that disagrees with the pack", () => {
    const none = { byKey: new Map() } as never;
    expect(() => stampCardOrigins([card("1", "FAN", "OFF")], none, products)).toThrow("different origins");
    expect(() => stampCardOrigins([card("1", "OFF")], { byKey: new Map([["1.A", entry("alep", "1")]]) } as never, products)).toThrow("entry for side A names the publisher alep");
    expect(() => stampCardOrigins([card("1", "FAN")], { byKey: new Map([["1.A", entry(undefined)]]) } as never, products)).toThrow("ledger entry");
  });

  it("fails an official card whose side B ledger entry names a publisher, and a fan-made card whose side B entry names none", () => {
    const side = (key: string, publisher: string | undefined) => ({ byKey: new Map([[key, entry(publisher, "1")]]) }) as never;
    expect(() => stampCardOrigins([card("1", "OFF")], side("1.B", "alep"), products)).toThrow("entry for side B names the publisher alep");
    expect(() => stampCardOrigins([card("1", "FAN")], side("1.B", undefined), products)).toThrow("entry for side B");
    expect(stampCardOrigins([card("1", "FAN")], side("1.B", "alep"), products)[0]?.origin).toEqual({ publisher: "alep", version: "1" });
  });

  it("names the publisher of each fan-made pack, the one rule the stamp and the catalog's pack rows share", () => {
    expect([...publisherByPack(products)]).toEqual([["FAN", "alep"]]);
  });
});

describe("publisher declarations", () => {
  const scenario = (product: string) => ({ id: "s", product });
  it("finds the publisher of a product", () => {
    expect(publisherOfProduct("Fan Box", products)).toBe("alep");
    expect(publisherOfProduct("Official Box", products)).toBeUndefined();
  });

  it("agrees when a campaign and its products name one publisher, and reports a mixed campaign", () => {
    expect(publisherProblems([{ id: "c", publisher: "alep", products: ["Fan Box"], scenarios: [scenario("Fan Box")] }], products)).toEqual([]);
    expect(publisherProblems([{ id: "o", products: ["Official Box"], scenarios: [scenario("Official Box")] }], products)).toEqual([]);
    expect(publisherProblems([{ id: "m", publisher: "alep", products: ["Fan Box", "Official Box"], scenarios: [] }], products)).toEqual([expect.stringContaining("its product Official Box is official")]);
    expect(publisherProblems([{ id: "m", products: ["Fan Box"], scenarios: [] }], products)).toEqual([expect.stringContaining("is official and its product Fan Box is alep")]);
    expect(publisherProblems([], [{ name: "X", packs: [], publisher: "nobody" as "alep" }])).toEqual([expect.stringContaining("not declared")]);
  });

  it("fails an ALeP pack that no product with a publisher prints", () => {
    const packs = [{ code: "FAN", name: "ALeP - Fan" }, { code: "NEW", name: "ALeP - New" }, { code: "LISTED", name: "Other" }, { code: "OFF", name: "Official" }];
    expect(unpublishedPackProblems(packs, ["LISTED"], products)).toEqual([expect.stringContaining("NEW"), expect.stringContaining("LISTED")]);
    expect(unpublishedPackProblems(packs, [], [...products, { name: "New Box", packs: ["NEW"] }])).toEqual([expect.stringContaining("NEW")]);
    expect(unpublishedPackProblems([packs[0] as never, packs[3] as never], [], products)).toEqual([]);
  });
});
