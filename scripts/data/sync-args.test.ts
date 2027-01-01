import { describe, expect, it } from "vitest";

import { SYNC_USAGE, syncArguments } from "./sync-args.ts";

describe("syncArguments", () => {
  it("reads the sources named and leaves the values of --pack and --codes out of them", () => {
    expect(syncArguments(["scans", "--pack", "OHaUH", "--codes", "01001,01002", "--verbose"])).toEqual({ wanted: ["scans"], help: false, branch: null, from: null });
    expect(syncArguments([])).toEqual({ wanted: [], help: false, branch: null, from: null });
  });

  it("refuses a flag it does not know with the usage, so a bare run of every source does not start", () => {
    expect(() => syncArguments(["--pakc", "X"])).toThrow(SYNC_USAGE);
    expect(() => syncArguments(["--dry-run"])).toThrow(/Unknown flag --dry-run/);
  });

  it("takes the dragncards branch to pin, and refuses it for another source or with no value", () => {
    expect(syncArguments(["dragncards", "--branch", "alep"])).toEqual({ wanted: ["dragncards"], help: false, branch: "alep", from: null });
    expect(() => syncArguments(["rules", "--branch", "alep"])).toThrow("goes with dragncards");
    expect(() => syncArguments(["dragncards", "--branch"])).toThrow("takes a branch");
  });

  it("answers --help with help and names no source", () => {
    expect(syncArguments(["--help"])).toEqual({ wanted: [], help: true, branch: null, from: null });
  });

  it("takes the delivery of spanish-hd, and refuses --from for another source or a missing one", () => {
    expect(syncArguments(["spanish-hd", "--from", "C123HD.zip"])).toEqual({ wanted: ["spanish-hd"], help: false, branch: null, from: "C123HD.zip" });
    expect(() => syncArguments(["spanish", "--from", "x"])).toThrow("goes with spanish-hd");
    expect(() => syncArguments(["spanish-hd"])).toThrow("takes --from");
  });
});
