// Rules: rr.shadow-effects, rr.first-player, rr.the-word-choose (data/rules/entries.json); ledger lines 907202:A:1, 907208:A:2, 907205:A:2, 907206:A:2, 907207:A:1. What the table says of the Shelob's Lair Nightmare deck: it adds no tracker, zone or held card, so its pieces are the base
// scenario's: Shelob's resource dial counts the resources the Nightmare cards place on her, a card dealt to her lies facedown under her, in the staging area and in the engagement area, and the asks name who chooses. The engine decided each number; nothing here changes one.
import { describe, expect, it } from "vitest";

import { syncConstants } from "../../rules/interpret/constants.ts";
import { playedLayout } from "../../../test/harness/card-spec-play.ts";
import { reveal } from "../../../test/harness/card-spec.ts";
import { tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";

import { lairDials } from "../readouts/lair.ts";
import { zoneSelector } from "../store/selectors.ts";
import { ASKS } from "../words/asks/shelobs-lair.ts";

const ID = "shelobs-lair";
const SHELOB = "144040";

describe("Shelob's dial and her shadow cards", () => {
  it("907202:A:1 shows the resources the Nightmare cards place on Shelob on her dial", () => {
    const made = tableFromLayout(ID, { engaged: [{ code: SHELOB, seat: 0 }] });
    const state = syncConstants(made.state, made.ctx);
    const placed = { ...state, cards: Object.fromEntries(Object.entries(state.cards).map(([id, card]) => [id, card.code === SHELOB ? { ...card, resources: 2 } : card])) };
    expect(lairDials(placed, made.ctx, (code) => made.cards.get(code)?.name ?? code).find((dial) => dial.id === "shelob")).toMatchObject({ value: 2 });
  });
  const entriesOf = (layout: Layout, zone: "staging" | "engaged") => {
    const done = playedLayout(ID, layout, reveal("907208"));
    return zoneSelector(zone, 0)(done.run.state).entries.find((entry) => entry.card.code === SHELOB);
  };
  it("907208:A:2 draws the card dealt to Shelob facedown under her in the engagement area", () => {
    const shelob = entriesOf({ engaged: [{ code: SHELOB, seat: 0 }], deck: ["f0"] }, "engaged");
    expect(shelob?.attached.map((card) => [card.code, card.zone, card.face])).toEqual([["907208", "shadow", "down"]]);
  });
  it("907208:A:2 draws it under Shelob in the staging area as well", () => {
    const shelob = entriesOf({ staging: [SHELOB], deck: ["f0"] }, "staging");
    expect(shelob?.attached.map((card) => [card.code, card.zone, card.face])).toEqual([["907208", "shadow", "down"]]);
  });
});

describe("the choices of the Shelob's Lair Nightmare deck", () => {
  it("907205:A:2 and 907206:A:2 say the player who is asked chooses for themselves, and 907207:A:1 that each player removes their own character", () => {
    for (const key of ["907205:whenRevealed:1 @0 Choose", "907206:shadow:1 @0 Choose", "907207:whenRevealed:1 @0.0 Pick", "907207:shadow:1 @0 Pick", "907206:shadow:1 @0.exhaust.0 Pick"]) expect(ASKS[key], key).toMatchObject({ owned: true });
  });
});
