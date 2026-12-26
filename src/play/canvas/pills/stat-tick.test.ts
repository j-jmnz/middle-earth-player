// docs/design-system-table.md, Tokens and effects: a pill holds its icon, the number now and a triangle that points the way the number moved.
import { describe, expect, it } from "vitest";

import type { StatBadge } from "../../cards/card-effects.ts";
import { chipWidth, TICK, tickPath } from "./stat-tick.ts";

const badge = (value: number, delta: number): StatBadge => ({ stat: "attack", icon: "attack", word: "Attack", value, delta, lasting: false, floored: false });
const points = (path: string) => [...path.matchAll(/[ML] (\S+) (\S+)/g)].map(([, x, y]) => ({ x: Number(x), y: Number(y) }));

describe("the triangle beside a changed number", () => {
  it("has its tip above the base when raised and under it when lowered, inside its room", () => {
    for (const up of [true, false]) {
      const [left, right, tip] = points(tickPath(10, 7, up));
      expect(left?.y).toBe(right?.y);
      expect((tip?.y ?? 0) < (left?.y ?? 0)).toBe(up);
      expect((right?.x ?? 0) - 10).toBeLessThanOrEqual(TICK);
    }
  });

  it("widens the pill by the total's digits, not by the change", () => {
    const measure = (text: string) => text.length * 6;
    expect(chipWidth(badge(3, 2), measure, 1)).toBe(chipWidth(badge(3, -10), measure, 1));
    expect(chipWidth(badge(12, 1), measure, 1) - chipWidth(badge(3, 1), measure, 1)).toBe(6);
  });
});
