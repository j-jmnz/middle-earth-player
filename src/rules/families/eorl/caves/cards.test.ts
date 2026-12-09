import { describe, expect, it } from "vitest";

import { choose, openCaves, optionsOf, runRecord } from "../../../../../test/harness/caves/caves-kit.ts";
import { atTravel, takeAction, triggersOf } from "../../../../../test/harness/caves/travel-kit.ts";
import { idOf } from "../../../../../test/harness/scene-kit.ts";
import { cellOf } from "./map.ts";

// Rules: rr.attachment-cards, alep.caves-movement; ledger lines 304129:A:2 and 304129:A:3, 304114:A:2 (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, Helm Hammerhand and the pack's encounter cards).
describe("Twisting Paths (304129:A:2, AttachToCave and SwapCaves)", () => {
  it("is attached faceup to the cave the first player picks, and stays there as an attachment", () => {
    const table = openCaves({ staging: ["304129"], caves: { at: ["304130"] } });
    const open = runRecord(table, [{ verb: "AttachToCave" }] as never, { code: "304129" });
    expect(optionsOf(open)).toHaveLength(12);
    const done = choose(table, open, idOf(open, "304135"));
    const card = done.cards[idOf(done, "304129")];
    expect([card?.host, card?.zone]).toEqual([idOf(done, "304135"), "attached"]);
    expect(done.cards[idOf(done, "304135")]?.attachments).toContain(idOf(done, "304129"));
  });

  it("is offered to any player at the cave in Travel and swaps the cave it was attached to for an adjacent one, after its cost discarded it", () => {
    const at = atTravel({ staging: ["304129"], caves: { at: ["304130"] } });
    const table = { state: at.run.state, ctx: at.made.ctx, cards: at.made.cards };
    const attached = choose(table, runRecord(table, [{ verb: "AttachToCave" }] as never, { code: "304129", state: table.state }), idOf(table.state, "304130"));
    expect(attached.cards[idOf(attached, "304129")]?.controller ?? null).toBeNull();
    // The window is the one the app opens for the Travel phase.
    const travel = { made: at.made, run: { state: { ...attached, phase: "Travel" as const, window: { kind: "pass" } as never, mode: "travel" as const }, steps: [] } };
    expect(triggersOf(travel, "304129")).toHaveLength(1);
    const before = cellOf(attached.caves!, idOf(attached, "304130"));
    const neighbor = idOf(attached, "304131");
    const done = takeAction(travel, "304129", [neighbor]).state;
    expect(done.cards[idOf(done, "304129")]?.zone).toBe("encounterDiscard");
    expect(cellOf(done.caves!, idOf(done, "304130"))).not.toEqual(before);
    expect(cellOf(done.caves!, neighbor)).toEqual(before);
    expect(done.caves?.at[0]).toBe(idOf(done, "304130"));
  });
});
