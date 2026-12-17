// Which pictures the queue may fetch (which.ts): the setting against a picture's origin. The Collection plays no part.
import { describe, expect, it } from "vitest";

import { allows, groupOffered, permittedKeys, settingTakes, whichForDownload, whichOf, type Allow } from "./which";
import type { Which } from "./state";

// o1, o2: official. f1: a fan-made picture of alep. g1: a fan-made picture of another publisher.
const ORIGIN: Record<string, string> = { f1: "alep", g1: "other" };
const plan = (which: Which, shared: string[] = []): Allow => ({ which, originOf: (key) => ORIGIN[key] ?? null, shared: new Set(shared) });
const KEYS = ["o1", "o2", "f1", "g1"];

describe("what the queue may fetch", () => {
  it("Official fetches no fan-made picture", () => {
    expect(permittedKeys(KEYS, plan("official"))).toEqual(["o1", "o2"]);
  });

  it("Both fetches both kinds, of every publisher", () => {
    expect(permittedKeys(KEYS, plan("both"))).toEqual(KEYS);
  });

  it("Fan-made fetches the fan-made pictures and only the official ones a fan-made scenario or a kept deck uses", () => {
    expect(permittedKeys(KEYS, plan("fan-made", ["o2"]))).toEqual(["o2", "f1", "g1"]);
    expect(permittedKeys(KEYS, plan("fan-made"))).toEqual(["f1", "g1"]);
  });

  it("is about pictures only: music, a booklet and every other file pass in every mode", () => {
    for (const which of ["official", "both", "fan-made"] as const) {
      expect(allows("file:m/loop.mp3", plan(which))).toBe(true);
      expect(allows("file:b/booklet.pdf", plan(which))).toBe(true);
    }
  });

  it("takes the setting as Official while the build lists no fan-made picture", () => {
    expect(whichOf("fan-made", false)).toBe("official");
    expect(whichOf("both", false)).toBe("official");
    expect(whichOf("fan-made", true)).toBe("fan-made");
  });

  it("offers a fan-made campaign's Download in every setting, and an official one's unless the setting is Fan-made", () => {
    expect(groupOffered(null, "official")).toBe(true);
    expect(groupOffered(null, "both")).toBe(true);
    expect(groupOffered(null, "fan-made")).toBe(false);
    for (const which of ["official", "both", "fan-made"] as const) expect(groupOffered("alep", which)).toBe(true);
  });

  it("says which campaigns the setting takes by itself", () => {
    expect(settingTakes("alep", "official")).toBe(false);
    expect(settingTakes("alep", "both")).toBe(true);
    expect(settingTakes(null, "fan-made")).toBe(false);
    expect(settingTakes(null, "official")).toBe(true);
  });

  it("turns Official to Both for a fan-made Download, and leaves every other setting", () => {
    expect(whichForDownload("alep", "official")).toBe("both");
    expect(whichForDownload("alep", "fan-made")).toBe("fan-made");
    expect(whichForDownload("alep", "both")).toBe("both");
    expect(whichForDownload(null, "official")).toBe("official");
    expect(whichForDownload(null, "fan-made")).toBe("fan-made");
  });
});
