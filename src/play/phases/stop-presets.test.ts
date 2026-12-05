// The Stops presets (stop-presets.ts): what each writes, which one a pair of settings matches, and Custom for the rest.
import { describe, expect, it } from "vitest";

import { DEFAULT_SETTINGS, DEFAULT_STOPS, STOP_POINTS, toggleStop } from "../../ui/table-settings.ts";
import { PRESET_NOTES, PRESET_WORDS, presetChange, presetOf, presetStops, STOP_PRESETS } from "./stop-presets.ts";

describe("stop presets", () => {
  it("writes each preset's own pair, and every one reads back as itself", () => {
    expect(presetChange("every")).toEqual({ stopsOn: false });
    expect(presetChange("key")).toEqual({ stopsOn: true, stops: ["3.3", "shadow"] });
    expect(presetChange("combat")).toEqual({ stopsOn: true, stops: ["6.2", "defense", "shadow", "damage", "strike"] });
    expect(presetChange("planning")).toEqual({ stopsOn: true, stops: [] });
    for (const preset of STOP_PRESETS) expect(presetOf({ ...DEFAULT_SETTINGS, ...presetChange(preset) })).toBe(preset);
  });

  it("keeps every list inside the round's windows, in round order", () => {
    for (const preset of ["key", "combat", "planning"] as const) {
      const list = presetStops(preset);
      expect(list.every((point) => (STOP_POINTS as readonly string[]).includes(point))).toBe(true);
      expect(list).toEqual(STOP_POINTS.filter((point) => list.includes(point)));
    }
  });

  it("is Every window while Stops are off, whatever list is held", () => {
    expect(presetOf({ stopsOn: false, stops: [] })).toBe("every");
    expect(presetOf({ stopsOn: false, stops: ["4.2"] })).toBe("every");
    expect(presetOf(DEFAULT_SETTINGS)).toBe("every");
  });

  it("is Custom when Stops are on and the list matches none", () => {
    expect(presetOf({ stopsOn: true, stops: ["3.3"] })).toBe("custom");
    expect(presetOf({ stopsOn: true, stops: toggleStop(presetStops("key"), "4.2") })).toBe("custom");
    expect(presetOf({ stopsOn: true, stops: toggleStop(presetStops("combat"), "strike") })).toBe("custom");
  });

  it("matches a list whatever order it was stored in", () => {
    expect(presetOf({ stopsOn: true, stops: ["shadow", "3.3"] })).toBe("key");
  });

  it("sets the Key moments list to the default stops, and gives each preset a one-line result", () => {
    expect(presetStops("key")).toEqual(DEFAULT_STOPS);
    for (const preset of STOP_PRESETS) expect(PRESET_NOTES[preset]).toMatch(/^The table stops .+\.$/);
  });

  it("names the four presets", () => {
    expect(STOP_PRESETS.map((preset) => PRESET_WORDS[preset])).toEqual(["Every window", "Key moments", "Combat only", "Planning and choices only"]);
  });
});
