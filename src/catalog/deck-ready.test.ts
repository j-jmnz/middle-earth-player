import { describe, expect, it } from "vitest";

import type { Effect } from "./boundary.ts";
import { deckReadyRefusal } from "./deck-ready.ts";
import type { DeckSaveCard, DeckSaveEntry } from "./deck-save.ts";

// Rules: rr.deckbuilding, hrd.encounter-keyword (data/rules/entries.json).
// "These cards do not count toward the player's deck minimum of 50 cards": a deck of 47 cards and 3 Ranger of the North is not ready.
const RANGER = "09015";
const ENCOUNTER: Effect = { id: `${RANGER}:constant:1`, cardCode: RANGER, lines: [`${RANGER}:A:1`], timing: "constant", instructions: [{ verb: "EncounterKeyword" }] };

const fact = (name: string, typeCode: string, deckLimit: number): DeckSaveCard => ({ name, typeCode, sphereCode: "neutral", deckLimit, deckLegal: true, traits: null });

function deckOf(count: number): { facts: Map<string, DeckSaveCard>; cards: DeckSaveEntry[] } {
  const facts = new Map<string, DeckSaveCard>([["h0", fact("Hero", "hero", 1)], [RANGER, fact("Ranger of the North", "ally", 3)]]);
  const cards = Array.from({ length: count }, (_, index) => {
    facts.set(`c${index}`, fact(`Card ${index}`, "ally", 3));
    return { code: `c${index}`, count: 1 };
  });
  return { facts, cards };
}

describe("hrd.encounter-keyword: the cards with the Encounter keyword are outside the 50 card minimum", () => {
  it("refuses 47 cards and 3 Rangers of the North, and takes 50 cards and 3 Rangers", () => {
    const short = deckOf(47);
    expect(deckReadyRefusal(["h0"], [...short.cards, { code: RANGER, count: 3 }], short.facts, [ENCOUNTER], [])?.rule).toBe("At least 50 cards.");
    const full = deckOf(50);
    expect(deckReadyRefusal(["h0"], [...full.cards, { code: RANGER, count: 3 }], full.facts, [ENCOUNTER], [])).toBeNull();
    // A lower minimum counts the same cards: 29 cards and 3 Rangers are short of a casual deck's 30.
    const casual = deckOf(29);
    expect(deckReadyRefusal(["h0"], [...casual.cards, { code: RANGER, count: 3 }], casual.facts, [ENCOUNTER], [], 30)?.rule).toBe("At least 30 cards.");
    expect(deckReadyRefusal(["h0"], [...short.cards, { code: RANGER, count: 3 }], short.facts, [ENCOUNTER], [], 30)).toBeNull();
  });
});
