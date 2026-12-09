import { describe, expect, it } from "vitest";

import { openCaves, runRecordSettled } from "../../../../../test/harness/caves/caves-kit.ts";
import { idOf } from "../../../../../test/harness/scene-kit.ts";

// Rules: alep.search-this-cave, alep.clues, rr.reveal; ledger lines 304142:B:3, 304143:A:1 (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, Clues and the Clue deck).
const SEARCH = [{ verb: "SearchThisCave" }, { verb: "CompleteSearch" }] as never;
const damageOf = (state: ReturnType<typeof openCaves>["state"], code: string): number => state.cards[idOf(state, code)]?.damage ?? 0;

describe("SearchThisCave", () => {
  it("reveals the clue as an encounter card (a location to the staging area), then puts a damage token on the cave its corner names", () => {
    // Radiant Caverns 304121 is a location that names Jewelled Cavern 304133.
    const table = openCaves({ deck: ["304113", "304113"], caves: { at: ["304134"], clues: { "304134": "304121" } } });
    const done = runRecordSettled(table, SEARCH);
    expect(done.cards[idOf(done, "304121")]?.zone).toBe("staging");
    expect(damageOf(done, "304133")).toBe(1);
    expect(damageOf(done, "304134")).toBe(0);
  });

  it("sends a revealed treachery to the encounter discard pile, and the clue leaves the cave", () => {
    // Killing with Fear 304124 is a treachery that names Guarded Hall 304139.
    const table = openCaves({ deck: ["304113", "304113"], caves: { at: ["304130"], clues: { "304130": "304124" } } });
    const done = runRecordSettled(table, SEARCH);
    expect(done.cards[idOf(done, "304124")]?.zone).toBe("encounterDiscard");
    expect(damageOf(done, "304139")).toBe(1);
  });

  it("does nothing in a cave with no clue", () => {
    const table = openCaves({ deck: ["304113", "304113"], caves: { at: ["304130"] } });
    const done = runRecordSettled(table, SEARCH);
    expect(done.caves?.cells.map((id) => done.cards[id]?.damage ?? 0).every((damage) => damage === 0)).toBe(true);
  });

  it("keeps a damaged cave searchable: a damaged cave keeps its clue", () => {
    const table = openCaves({ deck: ["304113", "304113"], caves: { at: ["304130"], damage: ["304130"], clues: { "304130": "304124" } } });
    const done = runRecordSettled(table, SEARCH);
    expect(done.cards[idOf(done, "304124")]?.zone).toBe("encounterDiscard");
    expect(damageOf(done, "304139")).toBe(1);
  });
});

describe("the first stage", () => {
  // 11 caves are damaged but Guarded Hall: its search names Guarded Hall, so the damage lands on it and 1 undamaged cave remains when 2 stay clean.
  it("advances when exactly 1 undamaged cave remains after a search", () => {
    const damaged = Array.from({ length: 12 }, (_, at) => String(304130 + at)).filter((code) => code !== "304139" && code !== "304141");
    const table = openCaves({ deck: ["304113", "304113"], caves: { at: ["304130"], damage: damaged, clues: { "304130": "304124" } } });
    const done = runRecordSettled(table, SEARCH);
    expect(damageOf(done, "304139")).toBe(1);
    expect(done.caves?.cells.filter((id) => (done.cards[id]?.damage ?? 0) === 0)).toEqual([idOf(done, "304141")]);
  });
});
