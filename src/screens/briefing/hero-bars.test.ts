// The trade's bars on the hero list (docs/design-system.md, Briefing): the same with Spanish card text as with English.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { describe, expect, it } from "vitest";

import { temporaryCatalog } from "../../../test/harness/temp-catalog.ts";
import { cards } from "../../catalog/schema.ts";
import { spanishNamesOf } from "../data/spanish/card-names.ts";
import { heroBar } from "./hero-bars.ts";

const catalog = drizzle(new Database(temporaryCatalog(), { readonly: true }));
const heroes = catalog.select({ code: cards.code, name: cards.name, typeCode: cards.typeCode, sphereCode: cards.sphereCode }).from(cards).all().filter((row) => row.typeCode === "hero");
const byCode = new Map(heroes.map((row) => [row.code, row]));
const bars = (out: string, party: string[], fallen: string[]) => heroes.map((hero) => heroBar(hero, byCode, { out, parties: [party, []], seat: 0, fallen }));

describe("heroBar", () => {
  it("bars a hero by the English title, which another card of it shares", () => {
    const names = spanishNamesOf(catalog);
    // Two cards of Dáin Ironfoot, and a hero whose Spanish name is not the English one.
    expect(names.get("02116")).toBe(names.get("19084"));
    const dain = byCode.get("19084")!;
    expect(heroBar(dain, byCode, { out: "01001", parties: [["01001", "02116"], []], seat: 0, fallen: [] })).toBe("Already in the party");
    expect(heroBar(dain, byCode, { out: "02116", parties: [["02116"], []], seat: 0, fallen: [] })).toBe("Same name as the hero you replace");
    expect(heroBar(dain, byCode, { out: "01001", parties: [["01001"], []], seat: 0, fallen: ["02116"] })).toBe("Fell in this campaign");
  });

  it("gives no Spanish name to the rule, so the list is the same in both languages", () => {
    const names = spanishNamesOf(catalog);
    const renamed = heroes.filter((hero) => (names.get(hero.code) ?? hero.name) !== hero.name);
    expect(renamed.length).toBeGreaterThan(20);
    // Every renamed hero in the party is still barred as the one already there.
    for (const hero of renamed) {
      if (bars("01001", ["01001"], [])[heroes.indexOf(hero)] != null) continue;
      expect(bars("01001", ["01001", hero.code], [])[heroes.indexOf(hero)], hero.name).toBe("Already in the party");
    }
  });
});
