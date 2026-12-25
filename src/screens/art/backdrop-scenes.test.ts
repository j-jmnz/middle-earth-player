import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { matScenes, matToneOf, mordorScenes, PICTURE_FILES, pictureShape, scenes, scenesByTheme, TABLE_PICTURE, type SceneName } from "./backdrop-scenes.ts";

const ROOT = path.resolve(import.meta.dirname, "..", "..", "..");
const NAMES = ["moon", "hero", "path", "ember", "calm", "victory", "table"] as const satisfies readonly SceneName[];

describe("Mordor's scenes", () => {
  it("name the same seven scenes as the other themes, and none has fog", () => {
    expect(Object.keys(mordorScenes).sort()).toEqual([...NAMES].sort());
    expect(scenesByTheme.mordor).toBe(mordorScenes);
    for (const name of NAMES) expect(mordorScenes[name].fog, name).toEqual([]);
  });

  it("keep the near layer out of the menus' column to the page's margin and blur no near grain over the defeat and victory text", () => {
    for (const name of ["moon", "hero", "path", "calm"] as const) expect(mordorScenes[name].embers?.clear).toEqual([0.05, 0.95]);
    for (const name of ["ember", "victory"] as const) expect(mordorScenes[name].embers?.depth?.near).toBe(0);
  });

  it("lay the plain under the menus, the ember under the log and a lost game, the victory under a win, and its own picture, laid from the top edge, under the table", () => {
    expect(["moon", "hero", "path", "calm"].map((name) => mordorScenes[name as SceneName].picture)).toEqual(["plain", "plain", "plain", "plain"]);
    expect(mordorScenes.ember.picture).toBe("ember");
    expect(mordorScenes.victory.picture).toBe("victory");
    expect(mordorScenes.table.picture).toBeUndefined();
    expect(mordorScenes.table.pinned).toBeDefined();
    expect(mordorScenes.table.embers).toBeUndefined();
  });

  it("have a few embers on the plain, more under the ember and few under the victory, and the other themes have none", () => {
    const count = (name: SceneName) => mordorScenes[name].embers?.count ?? 0;
    expect(count("ember")).toBeGreaterThan(count("moon"));
    expect(count("moon")).toBeGreaterThan(count("victory"));
    expect(count("victory")).toBeGreaterThan(0);
    for (const name of NAMES) expect(scenes[name].embers ?? scenes[name].picture).toBeUndefined();
    for (const name of NAMES) expect(scenesByTheme.light[name].embers ?? scenesByTheme.light[name].picture).toBeUndefined();
  });

  it("start the embers in the lower half of the screen on the plain", () => {
    expect(mordorScenes.moon.embers?.from.y[0]).toBeGreaterThanOrEqual(0.5);
  });
});

describe("pictureShape", () => {
  it("takes the render nearer the screen's shape", () => {
    expect(pictureShape(390, 844)).toBe("portrait");
    expect(pictureShape(820, 1180)).toBe("portrait");
    expect(pictureShape(1024, 768)).toBe("landscape");
    expect(pictureShape(1440, 900)).toBe("landscape");
    expect(pictureShape(1100, 1300)).toBe("portrait");
  });
});

describe("the table over a playmat", () => {
  it("keeps the theme's ground and draws nothing of its own over the mat but its grit and a dark theme's rim", () => {
    for (const theme of ["dark", "light", "mordor"] as const) {
      const own = scenesByTheme[theme].table;
      const { ground, grit, fog, vignette, ...rest } = matScenes[theme];
      expect({ ground, grit, fog }, theme).toEqual({ ground: own.ground, grit: own.grit, fog: [] });
      expect(rest, theme).toEqual({});
      expect(vignette.alpha > 0, theme).toBe(theme !== "light");
    }
    expect(matToneOf).toEqual({ dark: "dark", light: "light", mordor: "dark" });
  });
});

describe("the bundled pictures", () => {
  it("are each required by backdrop-pictures.ts, which Node cannot load", () => {
    const source = readFileSync(path.join(ROOT, "src/screens/art/backdrop-pictures.ts"), "utf8");
    for (const shapes of Object.values(PICTURE_FILES)) for (const file of Object.values(shapes)) expect(source).toContain(`"../../../${file}"`);
    expect(source).toContain(`"../../../${TABLE_PICTURE.file}"`);
  });
});
