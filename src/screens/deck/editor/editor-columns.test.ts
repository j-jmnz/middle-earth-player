import { describe, expect, it } from "vitest";

import { SIDEBAR } from "../../../ui/size-class";
import { MIN_MAIN } from "../../nav/split-columns";
import { editorGridColumns, oneViewColumns } from "./editor-columns";

describe("editorGridColumns", () => {
  it("keeps a phone's three and a portrait tablet's six", () => {
    expect(editorGridColumns("compact", 0)).toBe(3);
    expect(editorGridColumns("medium", 0)).toBe(6);
  });
  it("adds columns with the measured width, so a card stays near 150", () => {
    expect(editorGridColumns("expanded", 480)).toBe(3);
    expect(editorGridColumns("expanded", 772)).toBe(4);
    expect(editorGridColumns("expanded", 1276)).toBe(7);
    expect(editorGridColumns("expanded", 1276 * 1.25, 1.25)).toBe(7);
  });
});

describe("oneViewColumns", () => {
  const room = (window: number) => window - SIDEBAR;
  it("stays in two modes while the pool would be under its minimum", () => {
    expect(oneViewColumns(room(1200))).toBeNull();
    expect(oneViewColumns(0)).toBeNull();
  });
  it("shows one view where the pool keeps its minimum, at every width and scale", () => {
    for (const s of [1, 1.25]) {
      for (const window of [1280, 1440, 1920, 2560]) {
        const width = room(window) * s;
        const columns = oneViewColumns(width, s);
        expect(columns).not.toBeNull();
        const pool = width - columns!.glance - columns!.list - 2 * columns!.gap;
        expect(pool).toBeGreaterThanOrEqual(MIN_MAIN * s);
        expect(columns!.glance).toBeLessThanOrEqual(360 * s);
        expect(columns!.list).toBeLessThanOrEqual(380 * s);
      }
    }
  });
});
