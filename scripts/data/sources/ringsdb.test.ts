import { describe, expect, it } from "vitest";

import { ALEP_PACKS, syncedPacks } from "./ringsdb.ts";

const packs = [
  { code: "Core", name: "Core Set" },
  { code: "CoE", name: "ALeP - Children of Eorl" },
  ...["TAP", "FotE", "TGoR", "TGC", "MotR", "BitI", "TNaA", "TSoEr", "TSR", "THo", "SNiB", "FitD", "TMoG", "TBP"].map((code) => ({ code, name: `ALeP - ${code}` })),
  { code: "TSotS", name: "ALeP - The Scouring of the Shire" },
  { code: "TMoG2", name: "ALeP - The Mirror of Galadriel 2" },
  { code: "ALePMotKA", name: "ALeP - Messenger of the King Stand-ins" },
];

describe("the RingsDB packs a sync keeps", () => {
  it("keeps the ALeP packs ALEP_PACKS names and the official packs, and skips the others", () => {
    expect(ALEP_PACKS).toEqual(["CoE", "TAP", "FotE", "TGoR", "TGC", "MotR", "BitI", "TNaA", "TSoEr", "TSR", "THo", "SNiB", "FitD", "TMoG", "TBP"]);
    expect(syncedPacks(packs).map((pack) => pack.code)).toEqual(["Core", ...ALEP_PACKS]);
    // The two packs with no in-scope card stay out until their scenarios are built.
    expect(syncedPacks(packs).map((pack) => pack.code)).not.toContain("TSotS");
    expect(syncedPacks(packs).map((pack) => pack.code)).not.toContain("TMoG2");
    expect(syncedPacks(packs, []).map((pack) => pack.code)).toEqual(["Core"]);
  });

  it("keeps the ALeP packs it is told to, and fails on a code that is not an ALeP pack", () => {
    expect(syncedPacks(packs, ["CoE"]).map((pack) => pack.code)).toEqual(["Core", "CoE"]);
    expect(() => syncedPacks(packs, ["Core"])).toThrow("no ALeP pack");
    expect(() => syncedPacks(packs, ["Nope"])).toThrow("no ALeP pack");
  });
});
