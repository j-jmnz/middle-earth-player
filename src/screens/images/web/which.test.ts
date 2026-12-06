// Which pictures the queue may fetch (which.ts): the setting against a picture's origin and the Collection.
import { describe, expect, it } from "vitest";

import { allows, groupOffered, permittedKeys, whichOf, type Allow } from "./which";
import type { Which } from "./state";

// o1, o2: official. f1: a fan-made picture of alep. g1: a fan-made picture of a publisher that is off.
const ORIGIN: Record<string, string> = { f1: "alep", g1: "other" };
const plan = (which: Which, on: string[] = ["alep"], shared: string[] = []): Allow => ({ which, originOf: (key) => ORIGIN[key] ?? null, on: new Set(on), shared: new Set(shared) });
const KEYS = ["o1", "o2", "f1", "g1"];

describe("what the queue may fetch", () => {
  it("Official fetches no fan-made picture, whatever the Collection says", () => {
    expect(permittedKeys(KEYS, plan("official", ["alep", "other"]))).toEqual(["o1", "o2"]);
  });

  it("Both fetches both kinds, but nothing of a publisher that is off in the Collection", () => {
    expect(permittedKeys(KEYS, plan("both"))).toEqual(["o1", "o2", "f1"]);
    expect(permittedKeys(KEYS, plan("both", ["alep", "other"]))).toEqual(KEYS);
  });

  it("Fan-made fetches the fan-made pictures and only the official ones a fan-made scenario or a kept deck uses", () => {
    expect(permittedKeys(KEYS, plan("fan-made", ["alep"], ["o2"]))).toEqual(["o2", "f1"]);
    expect(permittedKeys(KEYS, plan("fan-made"))).toEqual(["f1"]);
  });

  it("fetches no fan-made picture of a set that is off, in every mode", () => {
    for (const which of ["official", "both", "fan-made"] as const) expect(allows("f1", plan(which, []))).toBe(false);
  });

  it("is about pictures only: music, a booklet and every other file pass in every mode", () => {
    for (const which of ["official", "both", "fan-made"] as const) {
      expect(allows("file:m/loop.mp3", plan(which, []))).toBe(true);
      expect(allows("file:b/booklet.pdf", plan(which))).toBe(true);
    }
  });

  it("takes the setting as Official while the build lists no fan-made picture", () => {
    expect(whichOf("fan-made", false)).toBe("official");
    expect(whichOf("both", false)).toBe("official");
    expect(whichOf("fan-made", true)).toBe("fan-made");
  });

  it("offers a campaign's Download by the same rules", () => {
    const on = new Set(["alep"]);
    expect(groupOffered(null, "official", on)).toBe(true);
    expect(groupOffered(null, "both", on)).toBe(true);
    expect(groupOffered(null, "fan-made", on)).toBe(false);
    expect(groupOffered("alep", "official", on)).toBe(false);
    expect(groupOffered("alep", "both", on)).toBe(true);
    expect(groupOffered("alep", "fan-made", on)).toBe(true);
    expect(groupOffered("alep", "both", new Set())).toBe(false);
  });
});
