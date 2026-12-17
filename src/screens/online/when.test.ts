import { describe, expect, it } from "vitest";

import { dayLabel, timeOfDay } from "./when";

const NOW = Date.UTC(2026, 11, 15, 12, 0);

describe("the online screens' times", () => {
  it("say the day with no year in the current year and with it in another", () => {
    expect(dayLabel(Date.UTC(2026, 11, 22, 12), NOW, true)).toBe("22 December");
    expect(dayLabel(Date.UTC(2027, 0, 5, 12), NOW, true)).toBe("5 January 2027");
  });

  it("say the time on a 24 hour clock", () => {
    expect(timeOfDay(Date.UTC(2027, 0, 5, 14, 2))).toMatch(/^\d\d:\d\d$/);
  });
});
