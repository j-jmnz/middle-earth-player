import { describe, expect, it } from "vitest";

import type { Card } from "../../../src/catalog/card-facts.ts";
import { loadCards } from "../load-cards.ts";
import { packOriginsOf } from "../../build/catalog.ts";
import { publisherOfProduct, publisherProblems, stampCardOrigins } from "./origin.ts";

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

  it("fails a card printed in a fan-made and an official pack, and a ledger entry that disagrees with the pack", () => {
    const none = { byKey: new Map() } as never;
    expect(() => stampCardOrigins([card("1", "FAN", "OFF")], none, products)).toThrow("different origins");
    expect(() => stampCardOrigins([card("1", "OFF")], { byKey: new Map([["1.A", entry("alep", "1")]]) } as never, products)).toThrow("ledger entry names the publisher alep");
    expect(() => stampCardOrigins([card("1", "FAN")], { byKey: new Map([["1.A", entry(undefined)]]) } as never, products)).toThrow("ledger entry");
  });

  it("carries a pack's origin to the catalog and fails a pack of two origins", () => {
    const made = { ...card("1", "FAN"), origin: { publisher: "alep" as const } };
    expect([...packOriginsOf([made, card("4", "OFF")])]).toEqual([["FAN", "alep"]]);
    expect(() => packOriginsOf([made, card("5", "FAN")])).toThrow("different origins");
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
});
