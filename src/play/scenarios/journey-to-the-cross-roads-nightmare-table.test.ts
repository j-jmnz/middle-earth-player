// Rules: mec112.setup-journey-to-the-cross-roads, rr.first-player, rr.the-word-choose (data/rules/entries.json); ledger lines 907101:A:2, 907108:A:2, 907108:A:3. What the table says of the Journey to the Cross-roads Nightmare deck: it adds no tracker, zone or held card,
// so its pieces are the base scenario's: the Gate dial counts a Ware! Ware! card that went under The Black Gate, the Harad deck dial counts the Warriors the Setup put under The Cross-roads, and the asks name who chooses. The engine decided each number; nothing here changes one.
import { describe, expect, it } from "vitest";

import { syncConstants } from "../../rules/interpret/constants.ts";
import { tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";

import { roadsDials } from "../readouts/roads.ts";
import { ASKS } from "../words/asks/journey-to-the-cross-roads.ts";

const ID = "journey-to-the-cross-roads";
const GATE = "144027";
const dialsOf = (layout: Layout) => {
  const made = tableFromLayout(ID, layout);
  return roadsDials(syncConstants(made.state, made.ctx), made.ctx, (code) => made.cards.get(code)?.name ?? code);
};

describe("the Nightmare deck on the Gate and Harad dials", () => {
  it("907108:A:2 counts Ware! Ware! under The Black Gate on the Gate dial, which says cards and not enemies", () => {
    const shown = dialsOf({ staging: [GATE], under: [{ code: "907108", to: GATE }] }).find((dial) => dial.id === "gate");
    expect(shown).toMatchObject({ value: 1, limit: 4, name: "Cards facedown under The Black Gate, the players lose at 4:" });
    expect(shown?.limitWords).toContain("1 of 4 cards facedown under The Black Gate");
  });

  it("907101:A:2 counts the Southron Warriors the Setup put under The Cross-roads on the Harad deck dial", () => {
    const shown = dialsOf({ staging: ["144030"], piles: { haradDeck: ["907102", "907102", "144028"] } }).find((dial) => dial.id === "harad");
    expect(shown).toMatchObject({ value: 3, label: "Harad" });
  });
});

describe("the choices of the Journey to the Cross-roads Nightmare deck", () => {
  it("907108:A:3 says the first player chooses the enemy, which engages the defending player and is dealt a shadow card, and 907108:A:2 says the revealing player chooses", () => {
    expect(ASKS["907108:shadow:1 @0 Pick"]).toMatchObject({ owned: true, note: expect.stringContaining("It engages the defending player and is dealt a shadow card") });
    expect(ASKS["907108:whenRevealed:1 @0 Choose"]).toMatchObject({ owned: true, note: expect.stringContaining("you either place this card facedown under The Black Gate") });
  });
});
