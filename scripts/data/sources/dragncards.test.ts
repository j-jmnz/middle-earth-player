import { describe, expect, it } from "vitest";

import { packNamesOf, syncDragnCards } from "./dragncards.ts";

describe("DragnCards tables of the alep branch", () => {
  it("name their packs in the packName column", () => {
    const table = "databaseId\tname\timageUrl\tcardBack\ttype\tpackName\nx\tA\ta.jpg\tmulti\tAlly\tALeP - Children of Eorl\ny\tB\tb.jpg\tmulti\tHero\tALeP - Children of Eorl\n";
    expect([...packNamesOf(table)]).toEqual(["ALeP - Children of Eorl"]);
    expect(() => packNamesOf("databaseId\tname\n")).toThrow("packName");
  });

  it("pins the alep branch only to a record that is there, and names no other branch", async () => {
    await expect(syncDragnCards(undefined, { branch: "alep" })).rejects.toThrow("no dragncards record");
    await expect(syncDragnCards(undefined, { branch: "other" })).rejects.toThrow("only branch");
  });
});
