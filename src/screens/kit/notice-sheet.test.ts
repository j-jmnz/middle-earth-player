import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { splitNotice } from "./notice-parts.ts";

// The notice sheet (docs/design-system.md, Components, NoticeSheet): its first part is the sheet's header, and its two answers are the same
// secondary button, never a primary (user instruction, 2026-12-14).
describe("the notice sheet", () => {
  it("takes the first part as the header and the others as headed sections", () => {
    const parts = [
      { title: "One", sentences: ["a"] },
      { title: "Two", sentences: ["b", "c"] },
    ];
    expect(splitNotice(parts)).toEqual({ first: parts[0], rest: [parts[1]] });
  });

  it("refuses a notice with no part", () => {
    expect(() => splitNotice([])).toThrow();
  });

  it("draws both answers as secondary buttons on the sheet, with no primary", () => {
    const source = readFileSync(join(__dirname, "notice-sheet.tsx"), "utf8");
    expect(source).not.toMatch(/PrimaryButton/);
    expect(source.match(/<SecondaryButton\b/g)).toHaveLength(1);
    expect(source).toMatch(/<SecondaryButton\s+paper\b/);
  });
});
