import { describe, expect, it, vi } from "vitest";

// conditions.ts and families.ts import each other (families/mordor.ts reads renderCondition). With one module cache per worker (isolate: false), a worker that evaluated families.ts first used to build the condition table before FAMILY_CONDITIONS existed.
describe("condition templates, import order", () => {
  it("holds every family condition when families.ts is evaluated first", async () => {
    vi.resetModules();
    try {
      await import("./families.ts");
      const { conditionTemplates } = await import("./conditions.ts");
      const { FAMILY_CONDITIONS } = await import("./families.ts");
      const kinds = Object.keys(conditionTemplates());
      expect(Object.keys(FAMILY_CONDITIONS).filter((kind) => !kinds.includes(kind))).toEqual([]);
      expect(kinds.length).toBeGreaterThan(Object.keys(FAMILY_CONDITIONS).length);
    } finally {
      // Later files in this worker evaluate the modules again from a clean cache.
      vi.resetModules();
    }
  });
});
