// The report of a sync's doubtful texts (report.ts; docs/architecture.md, Spanish card text).
import { describe, expect, it } from "vitest";

import type { Card } from "../../../src/catalog/card-facts.ts";
import { oneLetter, spanishReport } from "./report.ts";

describe("oneLetter", () => {
  it("finds words one letter apart", () => {
    expect([oneLetter("incial", "inicial"), oneLetter("jugadpr", "jugador"), oneLetter("mazos", "mazo")]).toEqual([true, true, true]);
    expect([oneLetter("mazo", "mazo"), oneLetter("inflinja", "inflige"), oneLetter("roba", "ronda")]).toEqual([false, false, false]);
  });
});

describe("spanishReport", () => {
  it("lists every two-sided card whose side B reads side A's title", () => {
    const card = (code: string, back: boolean) => ({ code, name: "Quest", back: back ? { name: null, text: "" } : undefined }) as unknown as Card;
    const lines = spanishReport([card("1", true), card("2", true), card("3", false)], [{ code: "1", name: "Rey", nameB: "Rey" }, { code: "2", name: "Rey", nameB: "Reina" }, { code: "3", name: "Rey", nameB: "Rey" }]);
    expect(lines).toContain("side B under side A's title, all 1: 1");
  });
});
