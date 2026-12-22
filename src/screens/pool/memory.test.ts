import { describe, expect, it } from "vitest";

import { emptyPoolFilter } from "./filter";
import { poolMemory } from "./memory";

describe("poolMemory", () => {
  it("holds the last search and filters until it is cleared", () => {
    const memory = poolMemory<null>();
    expect(memory.read()).toBeNull();
    const kept = { search: "gand", filter: { ...emptyPoolFilter, spheres: ["lore"] }, inDeck: true, request: null };
    memory.write(kept);
    expect(memory.read()).toBe(kept);
    memory.write(null);
    expect(memory.read()).toBeNull();
  });
});
