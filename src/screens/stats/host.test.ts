// The live flag's gate (host.ts): a seam for the tests, the constant otherwise, and the constant is false in the committed tree until the stats server exists.
import { describe, expect, it } from "vitest";

import { STATS_SERVER_LIVE, statsLive } from "./host";

describe("statsLive", () => {
  it("takes the seam when one is given, whichever way, and the constant otherwise", () => {
    expect(statsLive(true)).toBe(true);
    expect(statsLive(false)).toBe(false);
    expect(statsLive()).toBe(STATS_SERVER_LIVE);
  });
});
