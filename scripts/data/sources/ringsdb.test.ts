import { describe, expect, it } from "vitest";

import { ALEP_PACKS, syncedPacks } from "./ringsdb.ts";

const packs = [
  { code: "Core", name: "Core Set" },
  { code: "CoE", name: "ALeP - Children of Eorl" },
  ...["TAP", "TSotS", "FotE", "TGoR", "TGC", "MotR", "BitI", "TNaA", "TSoEr", "TSR", "THo", "SNiB", "FitD", "TMoG", "TMoG2", "TBP"].map((code) => ({ code, name: `ALeP - ${code}` })),
  { code: "ALePMotKA", name: "ALeP - Messenger of the King Stand-ins" },
];

describe("the RingsDB packs a sync keeps", () => {
  it("keeps the ALeP packs ALEP_PACKS names and the official packs, and skips the others", () => {
    expect(ALEP_PACKS).toEqual(["CoE", "TAP", "TSotS", "FotE", "TGoR", "TGC", "MotR", "BitI", "TNaA", "TSoEr", "TSR", "THo", "SNiB", "FitD", "TMoG", "TMoG2", "TBP"]);
    expect(syncedPacks(packs).map((pack) => pack.code)).toEqual(["Core", ...ALEP_PACKS]);
    expect(syncedPacks(packs, []).map((pack) => pack.code)).toEqual(["Core"]);
  });

  it("keeps the ALeP packs it is told to, and fails on a code that is not an ALeP pack", () => {
    expect(syncedPacks(packs, ["CoE"]).map((pack) => pack.code)).toEqual(["Core", "CoE"]);
    expect(() => syncedPacks(packs, ["Core"])).toThrow("no ALeP pack");
    expect(() => syncedPacks(packs, ["Nope"])).toThrow("no ALeP pack");
  });
});
