// Rules: rr.ownership-and-control, rr.immune, rr.objective-cards, dcce.encounter-cards, mec109.immune-to-player-card-effects (data/rules/entries.json). Which cards' effects are player card effects.
import { describe, expect, it } from "vitest";

import { definePrinted, isPlayerCard } from "./printed.ts";

describe("isPlayerCard", () => {
  const ally = (extra: Parameters<typeof definePrinted>[0]) => definePrinted({ health: 3, willpower: 1, attack: 1, defense: 1, ...extra });
  it("a hero, an ally, an attachment and an event of a player deck are player cards", () => {
    expect(isPlayerCard(definePrinted({ code: "h", name: "h", type: "hero", sphere: "tactics" }))).toBe(true);
    expect(isPlayerCard(definePrinted({ code: "a", name: "a", type: "ally", sphere: "tactics" }))).toBe(true);
    expect(isPlayerCard(definePrinted({ code: "t", name: "t", type: "attachment", sphere: "tactics" }))).toBe(true);
    expect(isPlayerCard(definePrinted({ code: "e", name: "e", type: "event", sphere: "tactics" }))).toBe(true);
  });
  it("an objective ally of an encounter set is an encounter card, controlled by a player or not (Farin 22126, Faramir 06132)", () => {
    expect(isPlayerCard(ally({ code: "22126", name: "Farin", type: "objective", encounterSet: "The Land of Sorrow" }))).toBe(false);
    expect(isPlayerCard(ally({ code: "06132", name: "Faramir", type: "objective", encounterSet: "The Blood of Gondor" }))).toBe(false);
  });
  it("an objective ally with no encounter set is a campaign card a player owns, so its effects are player card effects (Mendor 01135, Yazan 16033)", () => {
    expect(isPlayerCard(ally({ code: "01135", name: "Mendor", type: "objective", encounterSet: "" }))).toBe(true);
    expect(isPlayerCard(ally({ code: "16033", name: "Yazan", type: "objective", encounterSet: null }))).toBe(true);
  });
  it("a card with an encounter back is an encounter card (dcce.encounter-cards)", () => {
    expect(isPlayerCard(definePrinted({ code: "s", name: "s", type: "event", sphere: "neutral", backType: "encounter" }))).toBe(false);
  });
});
