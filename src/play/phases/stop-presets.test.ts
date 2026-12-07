// The Stops presets (stop-presets.ts): what each writes, which one a pair of settings matches, and Custom for the rest.
import { describe, expect, it } from "vitest";

import { DEFAULT_SETTINGS, DEFAULT_STOPS, STOP_POINTS, toggleStop } from "../../ui/table-settings.ts";
import { pausesAt, PRESET_NOTES, PRESET_WORDS, presetChange, presetOf, presetStops, stepChange, STOP_PRESETS } from "./stop-presets.ts";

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
    for (const preset of STOP_PRESETS) expect(PRESET_NOTES[preset]).toMatch(/^The table pauses .+\.$/);
  });

  it("names the four presets", () => {
    expect(STOP_PRESETS.map((preset) => PRESET_WORDS[preset])).toEqual(["Every step", "Key moments", "Combat", "Fewest"]);
  });

  it("pauses at every window while Pauses are off, else at the held ones", () => {
    expect(STOP_POINTS.every((point) => pausesAt({ stopsOn: false, stops: [] }, point))).toBe(true);
    expect(STOP_POINTS.filter((point) => pausesAt({ stopsOn: true, stops: ["3.3"] }, point))).toEqual(["3.3"]);
  });

  it("takes one step out of Every step, toggles a held list, and keeps a full list as the player's own, named Every step", () => {
    const off = stepChange({ stopsOn: false, stops: ["3.3"] }, "7.4");
    expect(off).toEqual({ stopsOn: true, stops: STOP_POINTS.filter((point) => point !== "7.4") });
    expect(stepChange(off, "7.4")).toEqual({ stopsOn: true, stops: [...STOP_POINTS] });
    expect(presetOf(stepChange(off, "7.4"))).toBe("every");
    expect(stepChange({ stopsOn: true, stops: ["3.3", "shadow"] }, "shadow")).toEqual({ stopsOn: true, stops: ["3.3"] });
    expect(presetOf(stepChange({ stopsOn: true, stops: ["3.3"] }, "shadow"))).toBe("key");
  });
});
