// Which machines count as a handheld (handheld.ts), and the registry text it is read from on Windows.
import { describe, expect, it } from "vitest";

import { gamingMode, handheldOf, machineOfRegistry, NO_MACHINE } from "./handheld.ts";

const machine = (of: Partial<typeof NO_MACHINE>) => ({ ...NO_MACHINE, ...of });

describe("handheldOf", () => {
  it("knows a Steam Deck by its name or by Steam's variable", () => {
    expect(handheldOf("linux", {}, machine({ vendor: "Valve", product: "Jupiter" }))).toBe("steam");
    expect(handheldOf("linux", {}, machine({ vendor: "Valve", product: "Galileo" }))).toBe("steam");
    expect(handheldOf("linux", { SteamDeck: "1" }, NO_MACHINE)).toBe("steam");
  });

  it("knows the Ally, the Legion Go and the Claw, by the system they run", () => {
    const all = [
      machine({ vendor: "ASUSTeK COMPUTER INC.", board: "RC71L" }),
      machine({ vendor: "LENOVO", version: "Legion Go 8APU1" }),
      machine({ vendor: "LENOVO", version: "Legion Go S 8ARP1" }),
      machine({ vendor: "Micro-Star International Co., Ltd.", product: "Claw 8 AI+ A2VM" }),
    ];
    for (const each of all) {
      expect(handheldOf("win32", {}, each)).toBe("windows");
      expect(handheldOf("linux", {}, each)).toBe("steam");
    }
  });

  it("is none on any other computer", () => {
    expect(handheldOf("linux", {}, NO_MACHINE)).toBe("none");
    expect(handheldOf("win32", { SteamDeck: "1" }, machine({ vendor: "ASUSTeK COMPUTER INC.", board: "ROG STRIX B650-A" }))).toBe("none");
    expect(handheldOf("win32", {}, machine({ vendor: "LENOVO", version: "Legion 5 15ACH6H" }))).toBe("none");
    expect(handheldOf("darwin", { SteamDeck: "1" }, NO_MACHINE)).toBe("none");
  });
});

describe("gamingMode", () => {
  it("is Steam's own shell on Linux, not Desktop Mode", () => {
    expect(gamingMode("linux", { SteamDeck: "1", SteamGamepadUI: "1" })).toBe(true);
    expect(gamingMode("linux", { SteamDeck: "1" })).toBe(false);
    expect(gamingMode("win32", { SteamGamepadUI: "1" })).toBe(false);
  });
});

describe("machineOfRegistry", () => {
  it("reads the four names and leaves the rest", () => {
    const printed = "\r\nHKEY_LOCAL_MACHINE\\HARDWARE\\DESCRIPTION\\System\\BIOS\r\n    BiosMajorRelease    REG_DWORD    0x5\r\n    BaseBoardProduct    REG_SZ    RC71L\r\n    SystemManufacturer    REG_SZ    ASUSTeK COMPUTER INC.\r\n    SystemProductName    REG_SZ    ROG Ally RC71L_RC71L\r\n    SystemVersion    REG_SZ    1.0       \r\n";
    expect(machineOfRegistry(printed)).toEqual({ vendor: "ASUSTeK COMPUTER INC.", product: "ROG Ally RC71L_RC71L", version: "1.0", board: "RC71L" });
    expect(machineOfRegistry("")).toEqual(NO_MACHINE);
  });
});
