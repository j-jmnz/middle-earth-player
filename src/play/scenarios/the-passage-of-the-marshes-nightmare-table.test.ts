// Rules: mec112.mire, mec112.gollum-smeagol, rr.first-player, rr.the-word-choose (data/rules/entries.json); ledger lines 907002:A:1, 907003:A:1, 907004:A:1, 907003:A:3, 907008:A:2. What the table says of The Passage of the Marshes Nightmare deck: it adds no tracker, zone or held card, so its pieces
// are the base scenario's: the Mire dial reads the Mire X of the Nightmare locations, a Gollum's Rage dealt to Gollum lies facedown under him in the staging area and in the engagement area, and the asks name who chooses and who pays. The engine decided each number; nothing here changes one.
import { describe, expect, it } from "vitest";

import { syncConstants } from "../../rules/interpret/constants.ts";
import { playedLayout } from "../../../test/harness/card-spec-play.ts";
import { reveal } from "../../../test/harness/card-spec.ts";
import { tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";

import { marshesDials } from "../readouts/marshes.ts";
import { zoneSelector } from "../store/selectors.ts";
import { ASKS } from "../words/asks/the-passage-of-the-marshes.ts";

const ID = "the-passage-of-the-marshes";
const GOLLUM = "144075";
const mireDial = (layout: Layout) => {
  const made = tableFromLayout(ID, layout);
  return marshesDials(syncConstants(made.state, made.ctx), made.ctx, (code) => made.cards.get(code)?.name ?? code).find((dial) => dial.id === "mire");
};

describe("the Mire dial reads the Nightmare locations", () => {
  it("907002:A:1 shows the mire tokens on Festering Mire against its Mire 2", () => expect(mireDial({ staging: [{ code: "907002", resources: 1 }] })).toMatchObject({ value: 1, limit: 2 }));
  it("907003:A:1 shows the mire tokens on Candle-lit Pool against its Mire 3", () => expect(mireDial({ staging: [{ code: "907003", resources: 1 }] })).toMatchObject({ value: 1, limit: 3 }));
  it("907004:A:1 shows the mire tokens on Great Reed Thicket against its Mire 2, and the nearest location first", () => {
    expect(mireDial({ staging: [{ code: "907004", resources: 1 }, { code: "907003", resources: 1 }] })).toMatchObject({ value: 1, limit: 2, name: "Mire tokens on Great Reed Thicket, closest to discard:" });
  });
});

describe("Gollum's Rage under Gollum", () => {
  const entriesOf = (layout: Layout, zone: "staging" | "engaged") => {
    const done = playedLayout(ID, layout, reveal("907008"));
    return zoneSelector(zone, 0)(done.run.state).entries.find((entry) => entry.card.code === GOLLUM);
  };
  it("907008:A:2 draws the card dealt to Gollum facedown under him in the engagement area", () => {
    const gollum = entriesOf({ engaged: [{ code: GOLLUM, seat: 0 }], deck: ["f0"] }, "engaged");
    expect(gollum?.attached.map((card) => [card.code, card.zone, card.face])).toEqual([["907008", "shadow", "down"]]);
  });
  it("907008:A:2 draws it under Gollum in the staging area as well", () => {
    const gollum = entriesOf({ staging: [GOLLUM], deck: ["f0"] }, "staging");
    expect(gollum?.attached.map((card) => [card.code, card.zone, card.face])).toEqual([["907008", "shadow", "down"]]);
  });
});

describe("the choices of The Passage of the Marshes Nightmare deck", () => {
  it("907004:A:2 says the first player chooses for all the players, 907003:A:3 who pays and how much, and 907003:A:2 that each player searches for themselves", () => {
    expect(JSON.stringify(ASKS["907004:forced:1 @0 Choose"])).toContain("{owner} chooses for all the players");
    expect(JSON.stringify(ASKS["907003:travel:1 @0 SpendResources"])).toContain("1 of the 2 resources");
    expect(ASKS["907003:forced:1 @0.0 SearchMove"]).toMatchObject({ owned: true });
    expect(ASKS["907007:whenRevealed:1 @0.0 Choose"]).toMatchObject({ owned: true });
  });
});
