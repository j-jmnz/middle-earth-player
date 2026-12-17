// The Online tables list's rows (table-list.ts): each row's words from the server's table and the device's own row.
import { describe, expect, it } from "vitest";

import type { TableRow } from "../account/answers";
import type { OnlineGameRow } from "../data/online-games";
import { recapJson } from "./recap";
import { rowDetail, tableRows } from "./table-list";

const room = (over: Partial<TableRow>): TableRow => ({ code: "A".repeat(22), state: "playing", isPublic: false, scenarioId: "a-shadow-of-the-past", difficulty: null, hostConnected: true, updatedAt: 10, mySeat: 0, other: { seat: 1, publicId: "B".repeat(22), displayName: "Frodo" }, shortCode: null, ...over });
const game = (over: Partial<OnlineGameRow>): OnlineGameRow => ({ roomCode: "A".repeat(22), scenarioId: "a-shadow-of-the-past", seat: 0, other: { publicId: "B".repeat(22), displayName: "Frodo" }, state: "playing", turn: null, recap: null, thanked: null, updatedAt: 5, ...over });

describe("the Online tables rows", () => {
  it("says Your turn when the device's row says the table waits for the player, else Waiting for the other player's name", () => {
    expect(tableRows([room({})], [game({ turn: "mine" })])[0]).toMatchObject({ line: "Your turn", mine: true });
    expect(tableRows([room({})], [game({ turn: "theirs" })])[0]).toMatchObject({ line: "Waiting for Frodo", mine: false });
    expect(tableRows([room({})], [])[0]).toMatchObject({ line: "Waiting for Frodo" });
  });

  it("marks a game in play that waits for the other player, and no other row, as one to remind", () => {
    expect(tableRows([room({})], [game({ turn: "theirs" })])[0]?.waiting).toBe(true);
    expect(tableRows([room({})], [game({ turn: "mine" })])[0]?.waiting).toBe(false);
    expect(tableRows([room({ state: "full" })], [])[0]?.waiting).toBe(false);
    expect(tableRows([room({ state: "open", other: null })], [])[0]?.waiting).toBe(false);
    expect(tableRows([room({})], [game({ turn: "theirs", state: "over" })])[0]?.waiting).toBe(false);
  });

  it("takes the other player's name from the device's row when the server has none, and says so when no one sits", () => {
    expect(tableRows([room({ other: null })], [game({})])[0]?.other).toBe("Frodo");
    expect(tableRows([room({ state: "open", other: null })], [])[0]).toMatchObject({ line: "Waiting for the other player.", other: null });
    expect(tableRows([room({ state: "full" })], [])[0]?.line).toBe("Waiting room");
  });

  it("puts the other player's name in the detail line when the state does not say it", () => {
    expect(tableRows([room({})], [game({ turn: "mine" })])[0]?.detail).toBe("Your turn · Frodo");
    expect(tableRows([room({})], [game({ turn: "theirs" })])[0]?.detail).toBe("Waiting for Frodo");
    expect(tableRows([room({ state: "full" })], [])[0]?.detail).toBe("Waiting room · Frodo");
  });

  it("keeps a finished game that only the device holds, and lists the player's own turns first", () => {
    const rows = tableRows([room({ code: "C".repeat(22), updatedAt: 50 }), room({ updatedAt: 1 })], [game({ turn: "mine" }), game({ roomCode: "D".repeat(22), state: "over", updatedAt: 99 })]);
    expect(rows.map((row) => row.line)).toEqual(["Your turn", "Finished", "Waiting for Frodo"]);
  });

  it("lists a game the device saw end as Finished while the server's table still plays", () => {
    expect(tableRows([room({})], [game({ state: "over", turn: "mine" })])[0]).toMatchObject({ line: "Finished", mine: false });
    expect(tableRows([room({})], [game({ state: "stopped" })])[0]).toMatchObject({ line: "Stopped" });
  });
});

describe("the recap under a row's state", () => {
  const facts = recapJson({ move: "Engaged Forest Spider", ask: "Choose a defender", at: { round: 3, phase: "combat" } });

  it("adds the other player's last move and what the table asks, from the device's copy, and the round and phase a reminder names", () => {
    expect(tableRows([room({})], [game({ turn: "mine", recap: facts })])[0]).toMatchObject({ recap: "Frodo: Engaged Forest Spider. Choose a defender", at: { round: 3, phase: "combat" } });
  });

  it("shows what it showed before for a row with no recap, a recap that does not read, a table never opened on this device and a table that is not in play", () => {
    expect(tableRows([room({})], [game({})])[0]).toMatchObject({ recap: null, at: null });
    expect(tableRows([room({})], [game({ recap: "{" })])[0]).toMatchObject({ recap: null, at: null });
    expect(tableRows([room({})], [])[0]).toMatchObject({ recap: null, at: null });
    expect(tableRows([room({})], [game({ state: "over", recap: facts })])[0]).toMatchObject({ recap: null, at: null });
    expect(tableRows([room({ state: "full" })], [game({ recap: facts })])[0]).toMatchObject({ recap: null });
  });

  it("is a second line of the row's detail, after a note when the row has one", () => {
    const row = tableRows([room({})], [game({ turn: "mine", recap: facts })])[0];
    expect(row ? rowDetail(row) : null).toBe("Your turn · Frodo\nFrodo: Engaged Forest Spider. Choose a defender");
    expect(row ? rowDetail(row, "Sent not long ago") : null).toBe("Your turn · Frodo · Sent not long ago\nFrodo: Engaged Forest Spider. Choose a defender");
    const plain = tableRows([room({})], [game({ turn: "mine" })])[0];
    expect(plain ? rowDetail(plain) : null).toBe("Your turn · Frodo");
  });

  it("says the thanks the other player gave on the row of a finished table, and on no other row", () => {
    const over = tableRows([room({ state: "closed" })], [game({ state: "over", thanked: "goodPartner" })])[0];
    expect(over?.thanks).toBe("Frodo thanks you: Good partner.");
    expect(over ? rowDetail(over) : null).toBe("Finished · Frodo\nFrodo thanks you: Good partner.");
    expect(tableRows([room({})], [game({ thanked: "goodPartner" })])[0]?.thanks).toBeNull();
    expect(tableRows([room({ state: "closed" })], [game({ state: "over", thanked: "badPartner" })])[0]?.thanks).toBeNull();
    expect(tableRows([room({ state: "closed" })], [game({ state: "over" })])[0]?.thanks).toBeNull();
  });
});
