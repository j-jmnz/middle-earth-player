import { describe, expect, it } from "vitest";

import { NIGHTMARE_PLAYABLE, PLAYABLE_SCENARIOS } from "../../src/campaign/playable.ts";
import { EFFECTS } from "../../src/effects/index.ts";
import { loadCards } from "../data/load-cards.ts";
import { loadAnyScenario } from "../data/load-scenarios.ts";

// An enemy or a location that prints X for its Threat has no number in data/cards (`threat` is null): a constant record gives the Threat its value
// ("X is the number of players in the game", 142049:A:2). Without one the card adds nothing to the staging area, and a Response that reads its
// Threat (Merry, 10001:A:1) has nothing to read (issue #377).
const setsThreat = (code: string): boolean =>
  EFFECTS.some((effect) => effect.cardCode === code && effect.timing === "constant" && effect.instructions.some((instruction) => instruction.verb === "ModifyStat" && instruction.stat === "threat"));

describe("an enemy or a location of a playable scenario or Nightmare deck that prints a Threat of X", () => {
  it("has a constant record that gives its Threat a value", () => {
    const cards = new Map(loadCards().map((card) => [card.code, card]));
    const dealt = PLAYABLE_SCENARIOS.flatMap((id) => loadAnyScenario(id).cards.map((placement) => placement.code));
    const nightmare = NIGHTMARE_PLAYABLE.flatMap((id) => (loadAnyScenario(id).nightmare?.cards ?? []).map((row) => row.code));
    const codes = new Set([...dealt, ...nightmare]);
    const missing = [...codes].filter((code) => {
      const card = cards.get(code);
      return card != null && (card.type === "enemy" || card.type === "location") && card.threat == null && !setsThreat(code);
    });
    expect(missing).toEqual([]);
  });
});
