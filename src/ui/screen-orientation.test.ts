// The Screen orientation setting (screen-orientation.ts): what each choice does to a phone's and a tablet's screens, the reading routes and the sheets.
import { describe, expect, it } from "vitest";

import { readingOrientation, screenOrientation, sheetOrientations } from "./screen-orientation.ts";

describe("the screens' orientation", () => {
  it("on Auto, keeps a phone in portrait and lets a tablet turn", () => {
    expect(screenOrientation("auto", false)).toBe("portrait");
    expect(screenOrientation("auto", true)).toBe("all");
  });

  it("holds a phone and a tablet alike the way the player chose", () => {
    for (const tablet of [false, true]) {
      expect(screenOrientation("landscape", tablet)).toBe("landscape");
      expect(screenOrientation("portrait", tablet)).toBe("portrait");
    }
  });

  it("lets a card or a rule follow the phone, so the table is not turned back, but holds it in landscape with the rest", () => {
    expect(readingOrientation("auto")).toBe("all");
    expect(readingOrientation("portrait")).toBe("all");
    expect(readingOrientation("landscape")).toBe("landscape");
  });

  it("opens a sheet the way the screen under it stands", () => {
    expect(sheetOrientations("auto", false)).toEqual(["portrait"]);
    expect(sheetOrientations("auto", true)).toEqual(expect.arrayContaining(["portrait", "portrait-upside-down", "landscape-left", "landscape-right"]));
    expect(sheetOrientations("portrait", true)).toEqual(["portrait"]);
    for (const tablet of [false, true]) {
      expect(sheetOrientations("landscape", tablet)).toEqual(["landscape", "landscape-left", "landscape-right"]);
    }
  });
});
