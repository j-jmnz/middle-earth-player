import { describe, expect, it } from "vitest";

import { tableInStack } from "./table-stack.ts";

describe("a game in the stack", () => {
  it("is found anywhere in it, so Rules or a card opened from the table still has a game under it", () => {
    expect(tableInStack([{ name: "(tabs)" }, { name: "table/[saveId]" }])).toBe(true);
    expect(tableInStack([{ name: "(tabs)" }, { name: "standalone/table/[gameId]" }, { name: "rule/[id]" }])).toBe(true);
  });

  it("is not there on a stack without a table", () => {
    expect(tableInStack([{ name: "(tabs)" }, { name: "rule/[id]" }, { name: "deck/[id]" }])).toBe(false);
    expect(tableInStack([])).toBe(false);
    expect(tableInStack(undefined)).toBe(false);
  });
});
