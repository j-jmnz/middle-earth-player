// The sat-down decision: a seat that was free now holds a player and the player is not looking at that waiting room.
import { describe, expect, it } from "vitest";

import { satNoticeOn, seatsTaken, shouldWatch, type SeatedRoom } from "./decide";

const open = (code: string): SeatedRoom => ({ code, scenarioId: "passage-through-mirkwood", mySeat: 0, state: "open", other: null, isPublic: false });
const filled = (code: string, name: string | null = "Sam"): SeatedRoom => ({ code, scenarioId: "passage-through-mirkwood", mySeat: 0, state: "full", other: { seat: 1, publicId: "p".repeat(22), displayName: name }, isPublic: false });

describe("seatsTaken", () => {
  it("remembers a table whose second seat is free and tells nothing", () => {
    const look = seatsTaken(new Set(), [open("a")], null);
    expect([...look.free]).toEqual(["a"]);
    expect(look.sat).toEqual([]);
  });

  it("tells once when a seat that was free holds a player", () => {
    const first = seatsTaken(new Set(), [open("a")], null);
    const second = seatsTaken(first.free, [filled("a")], null);
    expect(second.sat).toEqual([{ code: "a", scenarioId: "passage-through-mirkwood", name: "Sam", isPublic: false }]);
    expect(second.free.size).toBe(0);
    expect(seatsTaken(second.free, [filled("a")], null).sat).toEqual([]);
  });

  it("tells nothing for a table the player is looking at, and forgets it", () => {
    const look = seatsTaken(new Set(["a"]), [filled("a")], "a");
    expect(look.sat).toEqual([]);
    expect(look.free.size).toBe(0);
  });

  it("tells a table the player is not looking at while another waiting room is on screen", () => {
    expect(seatsTaken(new Set(["a", "b"]), [filled("a"), open("b")], "b").sat.map((item) => item.code)).toEqual(["a"]);
  });

  it("tells nothing for a table first seen with a player, a table the player does not host or a table that closed", () => {
    expect(seatsTaken(new Set(), [filled("a")], null).sat).toEqual([]);
    expect(seatsTaken(new Set(["a"]), [{ ...filled("a"), mySeat: 1 }], null).sat).toEqual([]);
    const gone = seatsTaken(new Set(["a"]), [], null);
    expect(gone.sat).toEqual([]);
    expect(gone.free.size).toBe(0);
  });

  it("keeps a table free after a player left it and tells the next one", () => {
    const first = seatsTaken(new Set(["a"]), [filled("a")], null);
    const again = seatsTaken(first.free, [open("a")], null);
    expect([...again.free]).toEqual(["a"]);
    expect(seatsTaken(again.free, [filled("a", null)], null).sat[0]?.name).toBeNull();
  });
});

describe("shouldWatch", () => {
  const base = { on: true, signedIn: true, seeded: true, known: ["a"], looking: null };
  it("asks only when the switch is on, the player is signed in and a waiting table is not on screen", () => {
    expect(shouldWatch(base)).toBe(true);
    expect(shouldWatch({ ...base, on: false })).toBe(false);
    expect(shouldWatch({ ...base, signedIn: false })).toBe(false);
    expect(shouldWatch({ ...base, known: [] })).toBe(false);
    expect(shouldWatch({ ...base, looking: "a" })).toBe(false);
    expect(shouldWatch({ ...base, known: ["a", "b"], looking: "a" })).toBe(true);
  });

  it("asks once to find out which tables wait, before any is known", () => {
    expect(shouldWatch({ ...base, seeded: false, known: [] })).toBe(true);
    expect(shouldWatch({ ...base, seeded: false, known: ["a"], looking: "a" })).toBe(true);
  });
});

describe("satNoticeOn", () => {
  it("is on for a public table and off for a private one until the player chooses", () => {
    expect(satNoticeOn(null, true)).toBe(true);
    expect(satNoticeOn(null, false)).toBe(false);
  });
  it("lets a stored choice hold for both kinds of table", () => {
    expect(satNoticeOn(false, true)).toBe(false);
    expect(satNoticeOn(true, false)).toBe(true);
    expect(satNoticeOn(true, true)).toBe(true);
    expect(satNoticeOn(false, false)).toBe(false);
  });
});
