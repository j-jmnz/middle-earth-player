// A card the table shows large (card-describe.ts): side B's words are marked as side B, so the Spanish words are side B's too.
import { describe, expect, it } from "vitest";

import { wordsNow } from "../../ui/words/index.ts";
import { describeCard } from "./card-describe.ts";

const input = { session: { world: { cards: new Map() }, facts: new Map() }, name: "Search for an Exit", picture: null, lost: false, w: wordsNow() };

describe("describeCard", () => {
  it("says side B only where the picture's key is side B's", () => {
    expect(describeCard(input, "03074", "03074.B").side).toBe("B");
    expect(describeCard(input, "03074", "03074")).not.toHaveProperty("side");
  });
});
