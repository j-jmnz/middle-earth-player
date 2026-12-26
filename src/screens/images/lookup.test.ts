// The one picture lookup (images/lookup.ts): a held Italian picture wins, Remove brings the English one back, a two-sided card holds each side on its own, and a scene stays English.
import { afterEach, describe, expect, it } from "vitest";

import { pictureAt } from "../table/card-lookups";
import { hasSideB } from "../pool/card-back";
import { hasPictureHere, languagePicture, pictureFor } from "./lookup";
import { shownCardImage } from "./policy";
import { DEFAULT_SETTINGS, tableSettings } from "../../ui/table-settings";
import { scanAssets } from "./scan-map";
import { publishCachedImage, withdrawCachedImage } from "./store";

const english = { uri: "file:///en/01001.jpg", width: 1200, height: 1700 };
const italian = { uri: "file:///it/01001.jpg", width: 550, height: 780 };
const italianB = { uri: "file:///it/01119B.jpg", width: 550, height: 780 };

const KEYS = ["es:01001", "de:01001", "es:01119", "01001", "01119", "it:01119", "01119.B", "01001.scene", "it:01001", "it:01119.B", "it:01001.scene"];
afterEach(() => {
  tableSettings.getState().hydrate(DEFAULT_SETTINGS);
  for (const key of KEYS) {
    withdrawCachedImage(key);
    delete scanAssets[key];
  }
});

describe("pictureFor", () => {
  it("gives the English file when no Italian picture is held", () => {
    publishCachedImage("01001", english);
    expect(pictureFor("01001")).toEqual({ cached: english, bundled: null });
    expect(languagePicture("01001")).toBeNull();
  });

  it("puts a held Italian picture before the bundled scan and the English file", () => {
    scanAssets["01001"] = { moduleId: 7, width: 1200, height: 1700 };
    publishCachedImage("01001", english);
    publishCachedImage("it:01001", italian);
    const held = pictureFor("01001");
    expect(held).toEqual({ cached: italian, bundled: null });
    expect(shownCardImage({ ...held, imagesrc: null }).source).toEqual({ uri: italian.uri });
  });

  it("gives the bundled scan, then the file, as before while nothing is held in Italian", () => {
    scanAssets["01001"] = { moduleId: 7, width: 1200, height: 1700 };
    publishCachedImage("01001", english);
    expect(shownCardImage({ ...pictureFor("01001"), imagesrc: null }).source).toBe(7);
  });

  it("returns to the English picture when the Italian one is withdrawn, and keeps the English entry meanwhile", () => {
    publishCachedImage("01001", english);
    publishCachedImage("it:01001", italian);
    withdrawCachedImage("it:01001");
    expect(pictureFor("01001")).toEqual({ cached: english, bundled: null });
  });

  it("holds each side of a two-sided card on its own", () => {
    scanAssets["01119.B"] = { moduleId: 9, width: 1200, height: 1700 };
    publishCachedImage("01119", english);
    publishCachedImage("it:01119", italian);
    expect(pictureFor("01119").cached).toBe(italian);
    // Side B has no Italian file: its English picture, never side A's.
    expect(pictureFor("01119.B")).toEqual({ cached: null, bundled: scanAssets["01119.B"] });
    publishCachedImage("it:01119.B", italianB);
    expect(pictureFor("01119.B")).toEqual({ cached: italianB, bundled: null });
  });

  it("never takes an Italian picture for a scene", () => {
    publishCachedImage("01001.scene", english);
    publishCachedImage("it:01001.scene", italian);
    expect(languagePicture("01001.scene")).toBeNull();
    expect(pictureFor("01001.scene")).toEqual({ cached: english, bundled: null });
  });

  it("draws a held Spanish or German picture the same way, and Italian before Spanish before German", () => {
    const spanish = { uri: "file:///es/01001.jpg", width: 336, height: 480 };
    const german = { uri: "file:///de/01001.jpg", width: 550, height: 780 };
    publishCachedImage("de:01001", german);
    expect(pictureFor("01001")).toEqual({ cached: german, bundled: null });
    publishCachedImage("es:01001", spanish);
    expect(pictureFor("01001").cached).toBe(spanish);
    publishCachedImage("it:01001", italian);
    expect(pictureFor("01001").cached).toBe(italian);
    withdrawCachedImage("it:01001");
    withdrawCachedImage("es:01001");
    expect(pictureFor("01001").cached).toBe(german);
    expect(pictureFor("01001", true)).toEqual({ cached: null, bundled: null });
  });

  it("draws the language the player chose and no other, whatever the menus say", () => {
    const spanish = { uri: "file:///es/01001.jpg", width: 336, height: 480 };
    publishCachedImage("01001", english);
    publishCachedImage("it:01001", italian);
    publishCachedImage("es:01001", spanish);
    tableSettings.getState().update({ language: "it", pictureLanguage: "es" });
    expect(pictureFor("01001").cached).toBe(spanish);
    // German is chosen and has no picture of this card: the English one, never the Italian or the Spanish.
    tableSettings.getState().update({ pictureLanguage: "de" });
    expect(pictureFor("01001").cached).toBe(english);
    tableSettings.getState().update({ pictureLanguage: "en" });
    expect(pictureFor("01001").cached).toBe(english);
  });

  it("skips the Italian picture when asked for the English one", () => {
    publishCachedImage("it:01001", italian);
    expect(pictureFor("01001", true)).toEqual({ cached: null, bundled: null });
  });
});

describe("hasPictureHere", () => {
  it("counts a bundled scan only, not a downloaded English or Italian file", () => {
    expect(hasPictureHere("01119.B")).toBe(false);
    publishCachedImage("01119.B", english);
    expect(hasPictureHere("01119.B")).toBe(false);
    publishCachedImage("it:01119.B", italianB);
    expect(hasPictureHere("01119.B")).toBe(false);
    withdrawCachedImage("it:01119.B");
    scanAssets["01119.B"] = { moduleId: 9, width: 1, height: 1 };
    expect(hasPictureHere("01119.B")).toBe(true);
  });

  it("leaves a card with a held Italian side B as it was, so a render never reads the cache", () => {
    const row = { code: "01119", typeCode: "hero", text: null, backImagesrc: null };
    expect(hasSideB(row)).toBe(false);
    publishCachedImage("it:01119.B", italianB);
    expect(hasSideB(row)).toBe(false);
  });
});

describe("the table's picture", () => {
  it("draws the Italian file, the English one again after Remove, and side A's Italian picture never on side B", () => {
    publishCachedImage("01119", english);
    expect(pictureAt("01119", 1, false)).toEqual({ uri: english.uri });
    publishCachedImage("it:01119", italian);
    expect(pictureAt("01119", 2, false)).toEqual({ uri: italian.uri });
    // Side B has no picture of its own: the fallback is side A's English picture.
    expect(pictureAt("01119.B", 2, false)).toEqual({ uri: english.uri });
    expect(pictureAt("01119.B", 3, true)).toBeNull();
    withdrawCachedImage("it:01119");
    expect(pictureAt("01119", 4, false)).toEqual({ uri: english.uri });
  });
});
