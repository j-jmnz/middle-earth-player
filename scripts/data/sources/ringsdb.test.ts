import { describe, expect, it } from "vitest";

import { ALEP_PACKS, syncedPacks } from "./ringsdb.ts";

const packs = [
  { code: "Core", name: "Core Set" },
  { code: "CoE", name: "ALeP - Children of Eorl" },
  { code: "ALePMotKA", name: "ALeP - Messenger of the King Stand-ins" },
];

describe("the RingsDB packs a sync keeps", () => {
  it("skips every ALeP pack until one is named, and keeps the official packs", () => {
    expect(ALEP_PACKS).toEqual([]);
    expect(syncedPacks(packs).map((pack) => pack.code)).toEqual(["Core"]);
  });

  it("keeps the ALeP packs it is told to, and fails on a code that is not an ALeP pack", () => {
    expect(syncedPacks(packs, ["CoE"]).map((pack) => pack.code)).toEqual(["Core", "CoE"]);
    expect(() => syncedPacks(packs, ["Core"])).toThrow("no ALeP pack");
    expect(() => syncedPacks(packs, ["Nope"])).toThrow("no ALeP pack");
  });
});
