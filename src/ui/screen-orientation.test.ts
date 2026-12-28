// The Screen orientation setting (screen-orientation.ts): what each choice does to a phone's and a tablet's screens, the reading routes and the sheets.
import { describe, expect, it } from "vitest";

import { canHoldOrientation, readingOrientation, screenOrientation, sheetOrientations } from "./screen-orientation.ts";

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

  it("opens a sheet the way the window stands, so one over the table does not turn it", () => {
    const landscape = ["landscape", "landscape-left", "landscape-right"];
    for (const option of ["auto", "portrait", "landscape"] as const) {
      expect(sheetOrientations(option, false, false)).toEqual(["portrait"]);
      expect(sheetOrientations(option, false, true)).toEqual(landscape);
    }
    expect(sheetOrientations("portrait", true, true)).toEqual(landscape);
    expect(sheetOrientations("auto", true, true)).toEqual(expect.arrayContaining(["portrait", "portrait-upside-down", "landscape-left", "landscape-right"]));
  });

  it("is offered wherever the system honours it: not on a tablet from Android 16", () => {
    expect(canHoldOrientation("android", 36, true)).toBe(false);
    expect(canHoldOrientation("android", 35, true)).toBe(true);
    expect(canHoldOrientation("android", 36, false)).toBe(true);
    expect(canHoldOrientation("ios", 26, true)).toBe(true);
  });
});
