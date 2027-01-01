// The report of a sync's doubtful texts (report.ts; docs/architecture.md, Spanish card text).
import { describe, expect, it } from "vitest";

import { oneLetter } from "./report.ts";

describe("oneLetter", () => {
  it("finds words one letter apart", () => {
    expect([oneLetter("incial", "inicial"), oneLetter("jugadpr", "jugador"), oneLetter("mazos", "mazo")]).toEqual([true, true, true]);
    expect([oneLetter("mazo", "mazo"), oneLetter("inflinja", "inflige"), oneLetter("roba", "ronda")]).toEqual([false, false, false]);
  });
});
