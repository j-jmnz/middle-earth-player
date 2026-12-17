// When the first-open statistics sheet shows (sheet-gate.ts).
import { describe, expect, it } from "vitest";

import { EMPTY_RECORD } from "./record";
import { sheetKind, type GateInput } from "./sheet-gate";

const READY: GateInput = { enabled: true, loaded: true, known: true, signedIn: false, record: EMPTY_RECORD, onTable: false, otherSheet: false, ready: true };

describe("sheetKind", () => {
  it("tells a signed-out player both parts at the first open", () => {
    expect(sheetKind(READY)).toBe("both");
  });

  it("asks a player who signed out after sending a signal only about the games", () => {
    expect(sheetKind({ ...READY, record: { ...EMPTY_RECORD, lastDay: "2026-12-01" } })).toBe("games");
  });

  it("shows no sheet to a signed-in player", () => {
    expect(sheetKind({ ...READY, signedIn: true })).toBeNull();
  });

  it("is never asked twice: any answer, or a shown sheet, ends it", () => {
    expect(sheetKind({ ...READY, record: { ...EMPTY_RECORD, shown: true } })).toBeNull();
    expect(sheetKind({ ...READY, record: { ...EMPTY_RECORD, gamesAnswered: true } })).toBeNull();
  });

  it("waits for the records, the pause, another sheet and the table, and shows nothing while the module is off", () => {
    for (const change of [{ loaded: false }, { known: false }, { ready: false }, { otherSheet: true }, { onTable: true }, { enabled: false }]) expect(sheetKind({ ...READY, ...change }), JSON.stringify(change)).toBeNull();
  });
});
