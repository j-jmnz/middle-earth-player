import { describe, expect, it } from "vitest";

import { choose, openCaves, optionsOf, runRecord } from "../../../../../test/harness/caves/caves-kit.ts";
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

  it("swaps the cave it is attached to with an adjacent cave, the tokens staying on their cards", () => {
    const table = openCaves({ staging: ["304129"], caves: { at: ["304130"] } });
    const attached = choose(table, runRecord(table, [{ verb: "AttachToCave" }] as never, { code: "304129" }), idOf(table.state, "304130"));
    const open = runRecord(table, [{ verb: "SwapCaves" }] as never, { code: "304129", state: attached });
    const [neighbor] = optionsOf(open);
    expect(neighbor).toBeDefined();
    const before = cellOf(attached.caves!, idOf(attached, "304130"));
    const done = choose(table, open, neighbor!);
    expect(cellOf(done.caves!, idOf(done, "304130"))).not.toEqual(before);
    expect(cellOf(done.caves!, neighbor!)).toEqual(before);
    expect(done.caves?.at[0]).toBe(idOf(done, "304130"));
  });
});
