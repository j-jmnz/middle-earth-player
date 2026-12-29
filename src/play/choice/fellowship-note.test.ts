// Rules: rr.resource-match, mec109.the-fellowship-sphere (data/rules/entries.json). A Fellowship-sphere card is paid only by a
// Fellowship hero, who is used only in the saga scenarios: a saga deck dealt in another scenario holds a card no hero can ever
// pay for, and the hand note says why (Frodo's Intuition, 141012, in Passage Through Mirkwood; issue #441).
import { describe, expect, it } from "vitest";

import { updateCard } from "../../rules/core/state.ts";
import { idOf, tableFromLayout } from "../../../test/harness/scene-kit.ts";
import { whyNotPlayable } from "./playable/why.ts";

const INTUITION = "141012";
const FELLOWSHIP_FRODO = "141001";

describe("the hand note of a Fellowship-sphere card", () => {
  it("says that only a saga scenario has a Fellowship hero to pay for it", () => {
    const table = tableFromLayout("passage-through-mirkwood", { phase: "Planning", hand: [INTUITION], heroResources: 4 }, { extra: [INTUITION, FELLOWSHIP_FRODO] });
    expect(whyNotPlayable(table.state, table.ctx, idOf(table.state, INTUITION), (id) => id)).toBe(
      "Only a Fellowship hero can pay for it, and those play only in the Lord of the Rings saga scenarios.",
    );
  });

  it("is null when a Fellowship hero at the table can pay for it", () => {
    const table = tableFromLayout("passage-through-mirkwood", { phase: "Planning", hand: [INTUITION], heroes: [FELLOWSHIP_FRODO] }, { extra: [INTUITION, FELLOWSHIP_FRODO] });
    const funded = updateCard(table.state, idOf(table.state, FELLOWSHIP_FRODO), { resources: 2 });
    expect(whyNotPlayable(funded, table.ctx, idOf(table.state, INTUITION), (id) => id)).toBeNull();
  });
});
