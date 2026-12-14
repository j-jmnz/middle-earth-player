import { describe, expect, it } from "vitest";

import { portraitLayout, portraitOf, portraitSource, PORTRAIT_FOCUS, PORTRAIT_REGIONS } from "./portrait.ts";
import { PORTRAIT_OVERRIDES } from "./portrait-focus.ts";

const picture = { width: 853, height: 1200 };

describe("portraitSource", () => {
  it("fills the region's shorter side with a square and centres on the focus", () => {
    const region = { x: 0.2, y: 0.1, w: 0.6, h: 0.4 };
    const rect = portraitSource(picture, region, { x: 0.5, y: 0.5 }, 1);
    expect(rect.width).toBeCloseTo(480);
    expect(rect.height).toBeCloseTo(480);
    expect(rect.x + rect.width / 2).toBeCloseTo(853 * 0.5);
    expect(rect.y + rect.height / 2).toBeCloseTo(1200 * 0.3);
  });

  it("keeps the rectangle inside the region when the focus is at an edge", () => {
    const region = { x: 0.2, y: 0.1, w: 0.6, h: 0.4 };
    const left = portraitSource(picture, region, { x: 0, y: 0 }, 1);
    expect(left.x).toBeCloseTo(0.2 * 853);
    expect(left.y).toBeCloseTo(0.1 * 1200);
    const right = portraitSource(picture, region, { x: 1, y: 1 }, 1);
    expect(right.x + right.width).toBeCloseTo(0.8 * 853);
    expect(right.y + right.height).toBeCloseTo(0.5 * 1200);
  });

  it("cuts an arch, taller than wide, from the region's height", () => {
    const region = { x: 0.2, y: 0.03, w: 0.78, h: 0.55 };
    const rect = portraitSource(picture, region, { x: 0.5, y: 0.42 }, 0.8);
    expect(rect.width / rect.height).toBeCloseTo(0.8);
    expect(rect.height).toBeCloseTo(0.55 * 1200);
  });

  it("cuts a wide opening from the region's width", () => {
    const rect = portraitSource(picture, { x: 0, y: 0, w: 0.5, h: 0.5 }, { x: 0.5, y: 0.5 }, 2);
    expect(rect.width).toBeCloseTo(0.5 * 853);
    expect(rect.height).toBeCloseTo((0.5 * 853) / 2);
  });
});

describe("portraitOf", () => {
  it("gives a layout's region and focus, and null for a type no avatar draws", () => {
    expect(portraitOf("01001", "hero")).toEqual({ layout: "hero", region: PORTRAIT_REGIONS.hero, focus: PORTRAIT_FOCUS.hero });
    expect(portraitOf("01001", "event")).toBeNull();
    expect(portraitLayout("ship-enemy")).toBe("ship-enemy");
  });

  it("applies an override by card code, over the layout's own", () => {
    const overrides = { "01001": { focus: { x: 0.3, y: 0.2 }, reason: "the subject stands at the left" }, "01002": { region: { x: 0, y: 0, w: 1, h: 0.5 }, reason: "a full-width print" } };
    expect(portraitOf("01001", "hero", overrides)?.focus).toEqual({ x: 0.3, y: 0.2 });
    expect(portraitOf("01001", "hero", overrides)?.region).toEqual(PORTRAIT_REGIONS.hero);
    expect(portraitOf("01002", "hero", overrides)).toEqual({ layout: "hero", region: { x: 0, y: 0, w: 1, h: 0.5 }, focus: PORTRAIT_FOCUS.hero });
    expect(portraitOf("01003", "hero", overrides)?.focus).toEqual(PORTRAIT_FOCUS.hero);
  });

  it("gives every committed override a reason", () => {
    for (const override of Object.values(PORTRAIT_OVERRIDES)) {
      expect(override.reason.length).toBeGreaterThan(10);
      expect(override.focus ?? override.region).toBeDefined();
    }
  });
});
